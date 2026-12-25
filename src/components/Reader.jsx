import { useEffect, useRef, useState } from 'react'
import { profile } from '../content/profile'

const cache = new Map()

const norm = (s) =>
  s
    .replace(/\[\d+\]/g, '')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase()

function autolink(root) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  const re = /(https?:\/\/[^\s<]+[^\s<.,;:)])/g
  for (const n of nodes) {
    if (n.parentElement.closest('a') || !re.test(n.data)) continue
    re.lastIndex = 0
    const frag = root.ownerDocument.createDocumentFragment()
    let last = 0
    n.data.replace(re, (m, _g, off) => {
      frag.append(n.data.slice(last, off))
      const a = root.ownerDocument.createElement('a')
      a.href = m
      a.target = '_blank'
      a.rel = 'noreferrer'
      a.textContent = m.replace(/^https?:\/\//, '')
      frag.append(a)
      last = off + m.length
      return m
    })
    frag.append(n.data.slice(last))
    n.replaceWith(frag)
  }
}

function smartQuotes(root) {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  let prev = ' '
  for (const n of nodes) {
    if (n.parentElement.closest('a')) {
      prev = n.data.slice(-1) || prev
      continue
    }
    let out = ''
    for (const ch of n.data) {
      if (ch === '"') out += /[\s([{—–-]/.test(prev) ? '“' : '”'
      else if (ch === "'") out += /[\s([{—–-]/.test(prev) ? '‘' : '’'
      else out += ch
      prev = ch
    }
    n.data = out
  }
}

async function convertDocx(item) {
  if (cache.has(item.id)) return cache.get(item.id)
  const mod = await import('mammoth/mammoth.browser.js')
  const mammoth = mod.default ?? mod
  const buf = await fetch(item.docx).then((r) => {
    if (!r.ok) throw new Error('missing file')
    return r.arrayBuffer()
  })
  const { value } = await mammoth.convertToHtml({ arrayBuffer: buf })
  const doc = new DOMParser().parseFromString(`<div id="root">${value}</div>`, 'text/html')
  const root = doc.getElementById('root')

  let notesHtml = ''
  const num = new Map()
  const notesList = [...root.querySelectorAll('ol')].find((ol) =>
    ol.querySelector('li[id^="footnote-"], li[id^="endnote-"]')
  )
  if (notesList) {
    notesList.querySelectorAll('a[href^="#footnote-ref-"], a[href^="#endnote-ref-"]').forEach((a) => a.remove())
    notesList.querySelectorAll('li').forEach((li, i) => {
      const n = i + 1
      num.set(li.id.replace(/^\D+/, ''), n)
      li.id = `fn-${n}`
      const back = doc.createElement('a')
      back.href = `#fnref-${n}`
      back.className = 'fn-back'
      back.setAttribute('aria-label', 'Back to text')
      back.textContent = '↩'
      ;(li.lastElementChild || li).append(' ', back)
    })
    autolink(notesList)
    notesHtml = notesList.innerHTML
    notesList.remove()
  }

  const kids = [...root.children]
  const key = norm(item.title).slice(0, 36)
  const idx = kids.findIndex((el) => norm(el.textContent).startsWith(key))
  let titleRefs = []
  if (idx >= 0) {
    titleRefs = [...kids[idx].querySelectorAll('a[href^="#footnote-"], a[href^="#endnote-"]')].map(
      (a) => num.get(a.getAttribute('href').replace(/^#\D+/, '')) ?? a.getAttribute('href').replace(/^#\D+/, '')
    )
    kids.slice(0, idx + 1).forEach((el) => el.remove())
  }

  root.querySelectorAll('a[href^="#footnote-"], a[href^="#endnote-"]').forEach((a) => {
    const raw = a.getAttribute('href').replace(/^#\D+/, '')
    const n = num.get(raw) ?? raw
    const ref = doc.createElement('a')
    ref.href = `#fn-${n}`
    ref.id = `fnref-${n}`
    ref.className = 'fn-ref'
    ref.dataset.note = n
    ref.textContent = n
    const sup = a.closest('sup')
    if (sup) sup.replaceChildren(ref)
    else a.replaceWith(ref)
  })

  // Strip empty Word bookmark anchors left behind by mammoth
  root.querySelectorAll('a').forEach((a) => {
    if (!a.textContent.trim() && !a.getAttribute('href')) a.remove()
  })
  root.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim()) p.remove()
  })

  autolink(root)
  smartQuotes(root)
  if (notesList) {
    const holder = doc.createElement('ol')
    holder.innerHTML = notesHtml
    holder.querySelectorAll('a').forEach((a) => {
      if (!a.textContent.trim() && !a.getAttribute('href')) a.remove()
    })
    smartQuotes(holder)
    notesHtml = holder.innerHTML
  }

  const out = { body: root.innerHTML, notes: notesHtml, titleRefs }
  cache.set(item.id, out)
  return out
}

export default function Reader({ item, onClose }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [progress, setProgress] = useState(0)
  const [pop, setPop] = useState(null)
  const dialogRef = useRef(null)
  const scroller = useRef(null)
  const notesRef = useRef(null)

  useEffect(() => {
    if (!item) return
    let alive = true
    setData(null)
    setFailed(false)
    setProgress(0)
    setPop(null)
    convertDocx(item)
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [item])

  useEffect(() => {
    if (!item) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [item, onClose])

  if (!item) return null

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    const max = el.scrollHeight - el.clientHeight
    setProgress(max > 0 ? el.scrollTop / max : 0)
    setPop(null)
  }

  const noteHtml = (n) =>
    notesRef.current
      ?.querySelector(`#fn-${n}`)
      ?.innerHTML.replace(/<a[^>]*class="fn-back"[^>]*>.*?<\/a>/, '')

  const onOver = (e) => {
    const a = e.target.closest?.('.fn-ref')
    if (!a || window.matchMedia('(hover: none)').matches) return
    const r = a.getBoundingClientRect()
    setPop({ n: a.dataset.note, x: r.left + r.width / 2, y: r.bottom })
  }

  const onOut = (e) => {
    if (e.target.closest?.('.fn-ref')) setPop(null)
  }

  const onClick = (e) => {
    const a = e.target.closest?.('a[href^="#fn"]')
    if (!a) return
    e.preventDefault()
    const el = scroller.current
    const id = a.getAttribute('href').slice(1)
    const target = el?.querySelector(`#${id}`)
    if (el && target) {
      const box = target.closest('li, p, h1') || target
      const top = box.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - el.clientHeight * 0.3
      el.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
      box.classList.remove('is-flash')
      void box.offsetWidth
      box.classList.add('is-flash')
    }
  }

  const words = item.words ?? (data ? data.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length : 0)
  const minutes = Math.max(1, Math.round(words / 230))

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="reader"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <header className="reader-bar">
        <button className="reader-back" onClick={onClose}>
          <span aria-hidden="true">←</span> Back
        </button>
        <span className={`reader-bar-title ${progress > 0.05 ? 'is-shown' : ''}`}>{item.title}</span>
        <div className="reader-bar-actions">
          {item.docx && (
            <a className="reader-download" href={item.docx} download>
              .docx
            </a>
          )}
          <button className="close-btn" onClick={onClose} aria-label="Close reader" title="Close (Esc)">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <span className="reader-progress" style={{ transform: `scaleX(${progress})` }} />
      </header>

      <div
        className="reader-scroll"
        ref={scroller}
        onScroll={onScroll}
        onMouseOver={onOver}
        onMouseOut={onOut}
        onClick={onClick}
      >
        <article className="essay">
          <p className="essay-kicker">
            {item.outlet} · {item.date}
          </p>
          <h1 className="essay-title">
            {item.title}
            {data?.titleRefs.map((n) => (
              <sup key={n}>
                <a className="fn-ref" href={`#fn-${n}`} id={`fnref-${n}`} data-note={n}>
                  {n}
                </a>
              </sup>
            ))}
          </h1>
          <p className="essay-byline">{profile.name}</p>
          {words > 0 && (
            <p className="essay-meta">
              {words.toLocaleString('en-GB')} words · about {minutes} min read
            </p>
          )}
          <hr className="essay-rule" />
          {failed && (
            <p className="muted-note">
              This document could not be loaded in-browser.{' '}
              <a href={item.docx} download>
                Download the Word file
              </a>
              .
            </p>
          )}
          {!data && !failed && <p className="essay-loading">Loading…</p>}
          {data && <div className="essay-body" dangerouslySetInnerHTML={{ __html: data.body }} />}
          {data?.notes && (
            <section className="essay-notes">
              <h2>Notes</h2>
              <ol ref={notesRef} dangerouslySetInnerHTML={{ __html: data.notes }} />
            </section>
          )}
          <footer className="essay-end">
            <button className="inline-action" onClick={onClose}>
              ← Return to site
            </button>
          </footer>
        </article>
      </div>

      {pop && (
        <div
          className="fn-pop"
          style={{
            left: Math.min(Math.max(pop.x, 180), window.innerWidth - 180),
            top: Math.min(pop.y + 10, window.innerHeight - 140),
          }}
        >
          <span className="fn-pop-num">{pop.n}</span>
          <span dangerouslySetInnerHTML={{ __html: noteHtml(pop.n) || '' }} />
        </div>
      )}
    </div>
  )
}

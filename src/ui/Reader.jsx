import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { findItem } from '../content/writings'
import { profile } from '../content/profile'
import { usePresence, CloseButton } from './Panel'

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

// Typographer's quotes for text typed with straight ones. Links are left alone.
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

// Word file -> clean article HTML + notes. Everything before (and including) the title paragraph is dropped,
// because the reader prints its own header.
async function convert(item) {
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

  // notes list. Word's internal note ids don't match the printed numbers, so number them by order.
  let notesHtml = ''
  const num = new Map()
  const notesList = [...root.querySelectorAll('ol')].find((ol) => ol.querySelector('li[id^="footnote-"], li[id^="endnote-"]'))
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

  // drop the cover block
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

  // footnote markers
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
    if (sup) {
      sup.replaceChildren(ref)
    } else a.replaceWith(ref)
  })
  root.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim()) p.remove()
  })
  autolink(root)
  smartQuotes(root)
  if (notesList) {
    const holder = doc.createElement('ol')
    holder.innerHTML = notesHtml
    smartQuotes(holder)
    notesHtml = holder.innerHTML
  }

  const out = { body: root.innerHTML, notes: notesHtml, titleRefs }
  cache.set(item.id, out)
  return out
}

function Essay({ item, visible, onBack, onClose }) {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [progress, setProgress] = useState(0)
  const [pop, setPop] = useState(null)
  const scroller = useRef()
  const notesRef = useRef()

  useEffect(() => {
    let alive = true
    convert(item)
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [item])

  const onScroll = () => {
    const el = scroller.current
    if (!el) return
    const max = el.scrollHeight - el.clientHeight
    setProgress(max > 0 ? el.scrollTop / max : 0)
    setPop(null)
  }

  const noteHtml = (n) => notesRef.current?.querySelector(`#fn-${n}`)?.innerHTML.replace(/<a[^>]*class="fn-back"[^>]*>.*?<\/a>/, '')

  // footnotes: hover shows the note beside the marker, click jumps to it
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
    const id = a.getAttribute('href').slice(1)
    const target = scroller.current.querySelector(`#${id}`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      target.classList.remove('is-flash')
      void target.offsetWidth
      target.classList.add('is-flash')
    }
  }

  const words = item.words ?? (data ? data.body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length : 0)
  const minutes = Math.max(1, Math.round(words / 230))

  return (
    <div className={`reader ${visible ? 'is-open' : ''}`} role="dialog" aria-label={item.title}>
      <header className="reader-bar">
        <button className="text-btn" onClick={onBack}>
          <span aria-hidden="true">←</span> Writing
        </button>
        <span className={`reader-bar-title ${progress > 0.04 ? 'is-shown' : ''}`}>{item.title}</span>
        <div className="reader-bar-actions">
          {item.docx && (
            <a className="text-btn" href={item.docx} download>
              Download .docx
            </a>
          )}
          <CloseButton onClick={onClose} />
        </div>
        <span className="reader-progress" style={{ transform: `scaleX(${progress})` }} />
      </header>

      <div className="reader-scroll" ref={scroller} onScroll={onScroll} onMouseOver={onOver} onMouseOut={onOut} onClick={onClick}>
        <article className="essay">
          <p className="eyebrow">
            Writing Sample · {item.date}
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
              {words.toLocaleString('en-GB')} words · about {minutes} minutes
            </p>
          )}
          <hr className="essay-rule" />
          {failed && <p className="quiet">This essay could not be loaded. <a href={item.docx}>Download the Word file</a>.</p>}
          {!data && !failed && <p className="essay-loading">Setting the type…</p>}
          {data && <div className="essay-body" dangerouslySetInnerHTML={{ __html: data.body }} />}
          {data?.notes && (
            <section className="essay-notes">
              <h2>Notes</h2>
              <ol ref={notesRef} dangerouslySetInnerHTML={{ __html: data.notes }} />
            </section>
          )}
          <footer className="essay-end">
            <button className="arrow-link" onClick={onBack}>
              <span aria-hidden="true">←</span> Back to the shelf
            </button>
          </footer>
        </article>
      </div>

      {pop && (
        <div className="fn-pop" style={{ left: Math.min(Math.max(pop.x, 180), window.innerWidth - 180), top: pop.y + 10 }}>
          <span className="fn-pop-num">{pop.n}</span>
          <span dangerouslySetInnerHTML={{ __html: noteHtml(pop.n) || '' }} />
        </div>
      )}
    </div>
  )
}

export default function Reader() {
  const reading = useStore((s) => s.reading)
  const closeReader = useStore((s) => s.closeReader)
  const close = useStore((s) => s.close)
  const item = reading ? findItem(reading) : null
  const last = useRef(item)
  if (item) last.current = item
  const [mounted, visible] = usePresence(!!item, 600)
  if (!mounted || !last.current) return null
  return <Essay item={last.current} visible={visible} onBack={closeReader} onClose={close} />
}

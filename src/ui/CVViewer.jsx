import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { useStore } from '../store'
import { profile } from '../content/profile'
import { loadPdf, renderPage } from './pdf'
import { usePresence, CloseButton } from './Panel'

const RATIO = 841.89 / 595.28
const LETTERS = ['C', 'V']

function layoutFor(vw, vh, zoomed) {
  const bar = 68
  if (!zoomed && vw >= 900) {
    const availH = vh - bar - 64
    const availW = Math.min(vw - 160, 1380)
    const gap = 32
    const pageW = Math.floor(Math.min(availH / RATIO, (availW - gap) / 2))
    return { mode: 'spread', pageW, gap }
  }
  const side = vw < 600 ? 28 : 96
  const pageW = Math.floor(Math.min(vw - side, zoomed ? 1040 : 720))
  return { mode: 'column', pageW, gap: 28 }
}

const lerp = (a, b, t) => a + (b - a) * t
const lerpPt = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) })
const rotAround = (p, c, ang) => {
  const s = Math.sin(ang)
  const k = Math.cos(ang)
  const dx = p.x - c.x
  const dy = p.y - c.y
  return { x: c.x + dx * k - dy * s, y: c.y + dx * s + dy * k }
}

function Stage({ visible, onClose }) {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  const [zoomed, setZoomed] = useState(false)
  const [doc, setDoc] = useState(null)
  const [error, setError] = useState(false)
  const [rendered, setRendered] = useState({})
  const [landed, setLanded] = useState(false)
  const [cardsGone, setCardsGone] = useState(false)
  const pageRefs = useRef([])
  const canvasRefs = useRef([])
  const cardRefs = useRef([])
  const layout = layoutFor(vp.w, vp.h, zoomed)
  const numPages = doc?.numPages ?? 2

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    loadPdf(profile.cv).then(setDoc).catch(() => setError(true))
  }, [])

  // (re)render pages at the current size
  useEffect(() => {
    if (!doc) return
    let cancelled = false
    const t = setTimeout(() => {
      for (let n = 1; n <= doc.numPages; n++) {
        const c = canvasRefs.current[n - 1]
        if (!c) continue
        renderPage(doc, n, c, layout.pageW).then(() => {
          if (!cancelled) setRendered((r) => ({ ...r, [n]: true }))
        })
      }
    }, 60)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [doc, layout.pageW])

  // the float: each sheet leaves the wall, straightens and drifts up to where its page will sit
  useLayoutEffect(() => {
    const rectsFn = useStore.getState().paperRects
    const starts = rectsFn ? rectsFn() : null
    const tweens = []
    LETTERS.forEach((_, i) => {
      const el = cardRefs.current[i]
      const target = pageRefs.current[i]?.getBoundingClientRect()
      if (!el || !target) return
      const W = target.width
      const Hh = target.height
      el.style.width = `${W}px`
      el.style.height = `${Hh}px`
      el.style.fontSize = `${W * 0.74}px`
      const end = {
        tl: { x: target.left, y: target.top },
        tr: { x: target.left + W, y: target.top },
        bl: { x: target.left, y: target.top + Hh },
      }
      let start = starts?.[i]
      if (!start) {
        const cx = target.left + W / 2
        const cy = target.top + Hh / 2 + 60
        const s = 0.5
        start = {
          tl: { x: cx - (W * s) / 2, y: cy - (Hh * s) / 2 },
          tr: { x: cx + (W * s) / 2, y: cy - (Hh * s) / 2 },
          bl: { x: cx - (W * s) / 2, y: cy + (Hh * s) / 2 },
        }
        el.style.opacity = '0'
        tweens.push(gsap.to(el, { opacity: 1, duration: 0.5 }))
      }
      const lift = Math.min(90, window.innerHeight * 0.09)
      const tilt = (i ? 3.2 : -4.2) * (Math.PI / 180)
      const st = { p: 0 }
      const apply = () => {
        const p = st.p
        const arc = Math.sin(Math.PI * p)
        let tl = lerpPt(start.tl, end.tl, p)
        let tr = lerpPt(start.tr, end.tr, p)
        let bl = lerpPt(start.bl, end.bl, p)
        const c = { x: (tr.x + bl.x) / 2, y: (tr.y + bl.y) / 2 }
        const ang = tilt * arc
        tl = rotAround(tl, c, ang)
        tr = rotAround(tr, c, ang)
        bl = rotAround(bl, c, ang)
        const dy = -lift * arc
        const a = (tr.x - tl.x) / W
        const b = (tr.y - tl.y) / W
        const cc = (bl.x - tl.x) / Hh
        const d = (bl.y - tl.y) / Hh
        el.style.transform = `matrix(${a},${b},${cc},${d},${tl.x},${tl.y + dy})`
        el.style.setProperty('--lift', arc.toFixed(3))
      }
      apply()
      tweens.push(
        gsap.to(st, {
          p: 1,
          duration: 1.45,
          delay: 0.08 + i * 0.1,
          ease: 'power3.inOut',
          onUpdate: apply,
          onComplete: () => i === LETTERS.length - 1 && setLanded(true),
        })
      )
    })
    if (!tweens.length) setLanded(true)
    return () => tweens.forEach((t) => t.kill())
  }, [])

  const allShown = landed && rendered[1] && (numPages < 2 || rendered[2])
  useEffect(() => {
    if (!allShown) return
    const t = setTimeout(() => setCardsGone(true), 700)
    return () => clearTimeout(t)
  }, [allShown])

  return (
    <div className={`cv-stage ${visible ? 'is-open' : ''} ${landed ? 'is-landed' : ''}`} role="dialog" aria-label="Curriculum Vitae">
      <div className="cv-veil" onClick={onClose} />
      <header className="cv-bar">
        <div className="cv-bar-title">
          <span className="cv-mono" aria-hidden="true">
            C<span>V</span>
          </span>
          <span>
            Curriculum Vitae
            <small>{numPages} pages · PDF</small>
          </span>
        </div>
        <div className="cv-bar-actions">
          <button className="text-btn" onClick={() => setZoomed((z) => !z)}>
            {zoomed ? 'Fit to screen' : 'Enlarge'}
          </button>
          <a className="text-btn" href={profile.cv} target="_blank" rel="noreferrer">
            Open
          </a>
          <a className="text-btn text-btn--solid" href={profile.cv} download={profile.cvFileName}>
            Download PDF
          </a>
          <CloseButton onClick={onClose} />
        </div>
      </header>

      <div
        className={`cv-pages cv-pages--${layout.mode}`}
        style={{ '--page-w': `${layout.pageW}px`, '--gap': `${layout.gap}px` }}
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {Array.from({ length: numPages }, (_, i) => (
          <div
            key={i}
            ref={(el) => (pageRefs.current[i] = el)}
            className={`cv-page ${landed && rendered[i + 1] ? 'is-shown' : ''}`}
            style={{ width: layout.pageW, height: Math.round(layout.pageW * RATIO) }}
            onClick={() => setZoomed((z) => !z)}
            title={zoomed ? 'Fit to screen' : 'Enlarge'}
          >
            <canvas ref={(el) => (canvasRefs.current[i] = el)} aria-label={`CV page ${i + 1}`} />
          </div>
        ))}
        {error && (
          <p className="cv-error">
            The PDF could not be displayed here. <a href={profile.cv}>Open it directly</a>.
          </p>
        )}
      </div>

      {!cardsGone &&
        LETTERS.map((l, i) => (
          <div key={l} ref={(el) => (cardRefs.current[i] = el)} className={`cv-card ${allShown ? 'is-gone' : ''}`} aria-hidden="true">
            <span>{l}</span>
          </div>
        ))}
    </div>
  )
}

export default function CVViewer() {
  const focus = useStore((s) => s.focus)
  const close = useStore((s) => s.close)
  const [mounted, visible] = usePresence(focus === 'cv', 500)
  if (!mounted) return null
  return <Stage visible={visible} onClose={close} />
}

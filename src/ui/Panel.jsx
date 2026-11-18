import { useEffect, useRef, useState } from 'react'

// Keeps children mounted long enough to play their exit transition.
export function usePresence(open, exitMs = 700) {
  const [mounted, setMounted] = useState(open)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (open) {
      setMounted(true)
      let r2
      const r1 = requestAnimationFrame(() => {
        r2 = requestAnimationFrame(() => setVisible(true))
      })
      return () => {
        cancelAnimationFrame(r1)
        cancelAnimationFrame(r2)
      }
    }
    setVisible(false)
    const t = setTimeout(() => setMounted(false), exitMs)
    return () => clearTimeout(t)
  }, [open, exitMs])
  return [mounted, visible]
}

export function CloseButton({ onClick, label = 'Close' }) {
  return (
    <button className="close-btn" onClick={onClick} aria-label={label} title={`${label} (Esc)`}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      </svg>
    </button>
  )
}

export default function Panel({ open, label, onClose, children, wide = false }) {
  const [mounted, visible] = usePresence(open, 700)
  const ref = useRef()
  useEffect(() => {
    if (visible) ref.current?.focus({ preventScroll: true })
  }, [visible])
  if (!mounted) return null
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      className={`panel ${wide ? 'panel--wide' : ''} ${visible ? 'is-open' : ''}`}
      role="dialog"
      aria-label={label}
    >
      <div className="panel-top">
        <CloseButton onClick={onClose} />
      </div>
      <div className="panel-inner">{children}</div>
    </aside>
  )
}

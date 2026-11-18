import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import { profile } from '../content/profile'
import { sections } from '../content/writings'

const NAV = [
  { id: 'cv', label: 'CV' },
  { id: 'writing', label: 'Writing' },
  { id: 'about', label: 'About' },
  { id: 'games', label: 'Games' },
]

export function Masthead() {
  const close = useStore((s) => s.close)
  const focus = useStore((s) => s.focus)
  const open = useStore((s) => s.open)
  const openSection = useStore((s) => s.openSection)
  const setHovered = useStore((s) => s.setHovered)
  const section = useStore((s) => s.section)
  return (
    <header className={`masthead ${focus ? 'is-quiet' : ''}`}>
      <button className="masthead-name" onClick={close}>
        <span className="name">{profile.name}</span>
        <span className="affil">{profile.affiliation}</span>
      </button>
      <nav className="masthead-nav" aria-label="Sections">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={focus === n.id ? 'is-active' : ''}
            onMouseEnter={() => !focus && setHovered(n.id, n.id === 'writing' ? section : null)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => !focus && setHovered(n.id, n.id === 'writing' ? section : null)}
            onBlur={() => setHovered(null)}
            onClick={() => {
              setHovered(null)
              n.id === 'writing' ? openSection(section) : open(n.id)
            }}
          >
            {n.label}
          </button>
        ))}
      </nav>
    </header>
  )
}

const LABELS = {
  cv: 'Curriculum Vitae',
  about: 'About · Contact',
  games: 'World Order',
}

export function Tooltip() {
  const hovered = useStore((s) => s.hovered)
  const shelf = useStore((s) => s.hoveredShelf)
  const focus = useStore((s) => s.focus)
  const ref = useRef()
  useEffect(() => {
    const move = (e) => {
      if (ref.current) ref.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 14}px)`
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [])
  let label = LABELS[hovered]
  if (hovered === 'writing') label = sections.find((s) => s.id === shelf)?.title ?? 'Writing'
  const show = !!label && !focus
  return (
    <div ref={ref} className={`tooltip ${show ? 'is-shown' : ''}`} aria-hidden="true">
      {label}
    </div>
  )
}

export function Hint() {
  const interacted = useStore((s) => s.interacted)
  const ready = useStore((s) => s.ready)
  const touch = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches
  return (
    <p className={`hint ${ready && !interacted ? 'is-shown' : ''}`}>
      {touch ? 'Tap' : 'Click'} the paper, the shelves, the screen or the table
    </p>
  )
}

export function Loader() {
  const ready = useStore((s) => s.ready)
  const setReady = useStore((s) => s.setReady)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const t = setTimeout(setReady, 6000)
    return () => clearTimeout(t)
  }, [setReady])
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => setGone(true), 1400)
    return () => clearTimeout(t)
  }, [ready])
  if (gone) return null
  return (
    <div className={`loader ${ready ? 'is-done' : ''}`} aria-hidden={ready}>
      <span className="loader-name">{profile.name}</span>
      <span className="loader-line" />
    </div>
  )
}

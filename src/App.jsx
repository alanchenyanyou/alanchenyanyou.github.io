import { useEffect } from 'react'
import Experience from './scene/Experience'
import { Masthead, Tooltip, Hint, Loader } from './ui/Chrome'
import CVViewer from './ui/CVViewer'
import Archive from './ui/Archive'
import Reader from './ui/Reader'
import About from './ui/About'
import Games from './ui/Games'
import { useStore } from './store'
import { loadPdf } from './ui/pdf'
import { profile } from './content/profile'

export default function App() {
  const ready = useStore((s) => s.ready)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      const s = useStore.getState()
      if (s.reading) s.closeReader()
      else if (s.focus) s.close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // warm the PDF once the room is up, so the CV opens without a wait
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => loadPdf(profile.cv).catch(() => {}), 1500)
    return () => clearTimeout(t)
  }, [ready])

  return (
    <>
      <div className={`stage ${ready ? 'is-ready' : ''}`}>
        <Experience />
      </div>
      <Masthead />
      <Hint />
      <Tooltip />
      <Archive />
      <About />
      <Games />
      <CVViewer />
      <Reader />
      <Loader />
    </>
  )
}

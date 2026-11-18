import { create } from 'zustand'

// focus: null | 'cv' | 'writing' | 'about' | 'games'
export const useStore = create((set, get) => ({
  ready: false,
  focus: null,
  section: 'op-eds',
  reading: null,
  hovered: null,
  hoveredShelf: null,
  interacted: false,
  // registered by the 3D papers so the DOM can start the float exactly where the sheets hang
  paperRects: null,

  setReady: () => set({ ready: true }),
  setHovered: (hovered, hoveredShelf = null) => set({ hovered, hoveredShelf }),
  open: (focus, extra = {}) => set({ focus, interacted: true, reading: null, ...extra }),
  openSection: (section) => set({ focus: 'writing', section, reading: null, interacted: true }),
  read: (id, section) => set({ focus: 'writing', reading: id, section: section ?? get().section, interacted: true }),
  closeReader: () => set({ reading: null }),
  close: () => set({ focus: null, reading: null }),
  registerPaperRects: (fn) => set({ paperRects: fn }),
}))

// ---------- hash routing: #/cv, #/writing/op-eds, #/read/taxi-driver, #/about, #/games
const SECTION_IDS = ['journal', 'op-eds', 'samples']

function stateToHash({ focus, section, reading }) {
  if (!focus) return ''
  if (focus === 'writing') return reading ? `#/read/${reading}` : `#/writing/${section}`
  return `#/${focus}`
}

function hashToState(hash, current) {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  const [head, sub] = parts
  if (!head) return { focus: null, reading: null }
  if (head === 'cv' || head === 'about' || head === 'games') return { focus: head, reading: null }
  if (head === 'writing')
    return { focus: 'writing', reading: null, section: SECTION_IDS.includes(sub) ? sub : current.section }
  if (head === 'read' && sub) return { focus: 'writing', reading: sub, section: current.section }
  return { focus: null, reading: null }
}

export function startHashSync(findItem) {
  const apply = () => {
    const s = useStore.getState()
    const next = hashToState(window.location.hash, s)
    if (next.reading) {
      const it = findItem(next.reading)
      if (!it) next.reading = null
      else next.section = it.section
    }
    if (next.focus) next.interacted = true
    useStore.setState(next)
  }
  apply()
  window.addEventListener('hashchange', apply)
  let last = stateToHash(useStore.getState())
  useStore.subscribe((s) => {
    const h = stateToHash(s)
    if (h === last) return
    last = h
    if (h === window.location.hash || (!h && !window.location.hash)) return
    const url = h || window.location.pathname + window.location.search
    window.history.pushState(null, '', url)
  })
}

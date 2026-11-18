import { useStore } from '../store'

// Pointer handlers shared by every clickable object in the room.
export function useInteractive(id, { onClick, shelf = null } = {}) {
  const setHovered = useStore((s) => s.setHovered)
  const open = useStore((s) => s.open)
  return {
    onPointerOver: (e) => {
      e.stopPropagation()
      setHovered(id, shelf)
      document.body.style.cursor = 'pointer'
    },
    onPointerOut: (e) => {
      e.stopPropagation()
      const s = useStore.getState()
      if (s.hovered === id && s.hoveredShelf === shelf) setHovered(null)
      document.body.style.cursor = ''
    },
    onClick: (e) => {
      e.stopPropagation()
      document.body.style.cursor = ''
      if (onClick) onClick(e)
      else open(id)
    },
  }
}

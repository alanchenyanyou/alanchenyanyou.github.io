import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { H, BOOKCASE, COLORS } from './layout'
import { makeCoverTexture, makeLabelTexture, rng } from './textures'
import { useInteractive } from './interaction'
import { useStore } from '../store'
import { sections } from '../content/writings'

const T = 0.024 // panel thickness
const { x0, x1, depth, height } = BOOKCASE
const W = x1 - x0
const CX = (x0 + x1) / 2
const BACK = -H + 0.012 // inner face of the back panel
const FRONT = -H + depth
const BOARDS = [0.52, 0.93, 1.34, 1.75, 2.16]

// compartment i sits on top of BOARDS[i]
const compartments = BOARDS.map((y, i) => ({
  y0: y + T,
  y1: i < BOARDS.length - 1 ? BOARDS[i + 1] : height - T,
}))
// which writing section lives in which compartment
const SHELF_OF = { samples: 1, 'op-eds': 2, journal: 3 }

const BOOK_COLORS = [
  '#2f3a4a', '#6b2e2a', '#3d4a3a', '#b08a4a', '#e6dccb', '#3a3836',
  '#6a7580', '#8a6f55', '#cdbfa6', '#4b3b52', '#f0ebe1', '#2b2f33',
]

function Mat({ color, roughness = 0.8 }) {
  return <meshStandardMaterial color={color} roughness={roughness} />
}

function Panel({ args, position, color = COLORS.shelf }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={args} />
      <Mat color={color} roughness={0.7} />
    </mesh>
  )
}

// Spine-out books for the general shelves.
function useBooks(seed, xa, xb, y0, maxH, gapChance = 0.12) {
  return useMemo(() => {
    const r = rng(seed)
    const out = []
    let x = xa
    while (x < xb - 0.03) {
      if (r() < gapChance) {
        x += 0.04 + r() * 0.12
        continue
      }
      if (r() < 0.1) {
        // a short horizontal stack
        const n = 2 + Math.floor(r() * 3)
        const w = 0.2 + r() * 0.05
        if (x + w > xb) break
        let y = y0
        for (let k = 0; k < n; k++) {
          const th = 0.025 + r() * 0.02
          out.push({ pos: [x + w / 2 + (r() - 0.5) * 0.01, y + th / 2, 0], size: [w - r() * 0.03, th, 0.17 + r() * 0.04], color: BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], rot: (r() - 0.5) * 0.08 })
          y += th
        }
        x += w + 0.01
        continue
      }
      const w = 0.022 + r() * 0.03
      const h = Math.min(maxH - 0.02, 0.22 + r() * 0.12)
      if (x + w > xb) break
      out.push({ pos: [x + w / 2, y0 + h / 2, 0], size: [w, h, 0.17 + r() * 0.05], color: BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)], rot: 0 })
      x += w + 0.002
    }
    return out
  }, [seed, xa, xb, y0, maxH, gapChance])
}

function Books({ books }) {
  return books.map((b, i) => (
    <mesh key={i} position={[b.pos[0], b.pos[1], FRONT - 0.03 - b.size[2] / 2]} rotation={[0, b.rot, 0]} castShadow receiveShadow>
      <boxGeometry args={b.size} />
      <Mat color={b.color} roughness={0.85} />
    </mesh>
  ))
}

// A face-out volume leaning against the back panel.
function FaceOut({ item, kind, x, y0, w = 0.24, h = 0.32 }) {
  const tex = useMemo(() => makeCoverTexture(item, kind), [item, kind])
  const lean = 0.2
  const zBase = FRONT - 0.035
  return (
    <group position={[x, y0, zBase]} rotation={[-lean, 0, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, 0.008]} />
        <meshStandardMaterial attach="material-0" color={item.cover?.paper || '#eee'} roughness={0.85} />
        <meshStandardMaterial attach="material-1" color={item.cover?.paper || '#eee'} roughness={0.85} />
        <meshStandardMaterial attach="material-2" color={item.cover?.paper || '#eee'} roughness={0.85} />
        <meshStandardMaterial attach="material-3" color={item.cover?.paper || '#eee'} roughness={0.85} />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.8} />
        <meshStandardMaterial attach="material-5" color={item.cover?.ink || '#333'} roughness={0.85} />
      </mesh>
    </group>
  )
}

function Bookend({ x, y0 }) {
  return (
    <group position={[x, y0, FRONT - 0.1]}>
      <mesh position={[0, 0.09, 0]} castShadow>
        <boxGeometry args={[0.012, 0.18, 0.12]} />
        <meshStandardMaterial color={COLORS.brass} roughness={0.35} metalness={0.8} />
      </mesh>
      <mesh position={[0.03, 0.003, 0]} castShadow>
        <boxGeometry args={[0.07, 0.006, 0.12]} />
        <meshStandardMaterial color={COLORS.brass} roughness={0.35} metalness={0.8} />
      </mesh>
    </group>
  )
}

// Loose manuscripts: the in-progress shelf.
function Manuscripts({ x, y0 }) {
  const sheets = [
    { dx: 0, rot: 0.06, th: 0.018 },
    { dx: 0.005, rot: -0.05, th: 0.012 },
    { dx: -0.004, rot: 0.11, th: 0.008 },
  ]
  let y = y0
  return (
    <group position={[x, 0, FRONT - 0.13]}>
      {sheets.map((s, i) => {
        const el = (
          <mesh key={i} position={[s.dx, y + s.th / 2, 0]} rotation={[0, s.rot, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.21, s.th, 0.297 * 0.62]} />
            <Mat color={i === 1 ? '#efe9de' : '#f7f4ee'} roughness={0.95} />
          </mesh>
        )
        y += s.th
        return el
      })}
      <mesh position={[0.02, y + 0.004, 0.02]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.0035, 0.0035, 0.15, 8]} />
        <meshStandardMaterial color="#2b2926" roughness={0.4} />
      </mesh>
    </group>
  )
}

function Label({ section, y }) {
  const tex = useMemo(() => makeLabelTexture(section.numeral, section.shelfLabel), [section])
  return (
    <mesh position={[CX, y + T / 2, FRONT - 0.01 + 0.0015]}>
      <planeGeometry args={[0.42, 0.42 * (160 / 1024)]} />
      <meshStandardMaterial map={tex} roughness={0.35} metalness={0.6} />
    </mesh>
  )
}

function ShelfContents({ section, comp }) {
  const items = section.items
  const kind = section.id === 'samples' ? 'sample' : 'oped'
  const margin = 0.1
  const usable = W - T * 2 - margin * 2
  const step = Math.min(0.28, items.length > 1 ? usable / items.length : 0.28)
  if (section.id === 'journal' && items.length === 0) {
    return (
      <>
        <Manuscripts x={x0 + 0.32} y0={comp.y0} />
        <Bookend x={x0 + 0.62} y0={comp.y0} />
      </>
    )
  }
  return (
    <>
      {items.map((it, i) => (
        <FaceOut key={it.id} item={it} kind={kind} x={x0 + T + margin + step * (i + 0.5)} y0={comp.y0} />
      ))}
      <Bookend x={x0 + T + margin + step * items.length + 0.02} y0={comp.y0} />
    </>
  )
}

function HitArea({ comp, sectionId }) {
  const openSection = useStore((s) => s.openSection)
  const handlers = useInteractive('writing', { shelf: sectionId, onClick: () => openSection(sectionId) })
  const h = comp.y1 - comp.y0 + T
  return (
    <mesh position={[CX, (comp.y0 + comp.y1) / 2, FRONT + 0.01]} {...handlers}>
      <planeGeometry args={[W, h]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

export default function Bookcase() {
  const hoveredShelf = useStore((s) => (s.hovered === 'writing' ? s.hoveredShelf : null))
  const focusShelf = useStore((s) => (s.focus === 'writing' ? s.section : null))
  const lightRef = useRef()
  const strips = useRef([])

  const decorLow = useBooks(21, x0 + T + 0.03, x1 - T - 0.03, compartments[0].y0, compartments[0].y1 - compartments[0].y0, 0.05)
  const decorTop = useBooks(42, x0 + T + 0.03, x1 - T - 0.03, compartments[4].y0, compartments[4].y1 - compartments[4].y0, 0.08)

  const active = hoveredShelf ?? focusShelf
  useFrame((_, dt) => {
    const idx = active ? SHELF_OF[active] ?? 2 : -1
    if (lightRef.current) {
      const targetY = idx >= 0 ? compartments[idx].y1 - 0.06 : lightRef.current.position.y
      lightRef.current.position.y = THREE.MathUtils.damp(lightRef.current.position.y, targetY, 10, dt)
      lightRef.current.intensity = THREE.MathUtils.damp(lightRef.current.intensity, idx >= 0 ? 0.9 : 0, 6, dt)
    }
    strips.current.forEach((m, i) => {
      if (!m) return
      const on = i === idx
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, on ? 3.2 : 0.5, 6, dt)
    })
  })

  return (
    <group>
      {/* carcass */}
      <Panel args={[W, height, T * 0.5]} position={[CX, height / 2, -H + T * 0.25]} color={COLORS.shelfInner} />
      <Panel args={[T, height, depth]} position={[x0 + T / 2, height / 2, -H + depth / 2]} />
      <Panel args={[T, height, depth]} position={[x1 - T / 2, height / 2, -H + depth / 2]} />
      <Panel args={[W, T, depth]} position={[CX, height - T / 2, -H + depth / 2]} />
      {BOARDS.map((y, i) => (
        <Panel key={i} args={[W - T * 2, T, depth - 0.01]} position={[CX, y + T / 2, -H + (depth - 0.01) / 2]} />
      ))}
      {/* recessed plinth and cabinet doors */}
      <Panel args={[W - T * 2, 0.08, depth - 0.04]} position={[CX, 0.04, -H + (depth - 0.04) / 2]} color="#3f2b1e" />
      {[0, 1].map((i) => {
        const dw = (W - T * 2 - 0.006) / 2
        const dx = x0 + T + dw / 2 + i * (dw + 0.006)
        return (
          <group key={i}>
            <Panel args={[dw, 0.42, 0.018]} position={[dx, 0.09 + 0.21, FRONT - 0.009]} />
            <mesh position={[dx + (i ? -1 : 1) * (dw / 2 - 0.05), 0.42, FRONT + 0.004]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.008, 0.008, 0.016, 12]} />
              <meshStandardMaterial color={COLORS.brass} roughness={0.3} metalness={0.85} />
            </mesh>
          </group>
        )
      })}

      {/* LED strips under each board (glow brighter on the active shelf) */}
      {compartments.map((c, i) => (
        <mesh key={i} position={[CX, c.y1 - 0.003, FRONT - 0.03]}>
          <boxGeometry args={[W - T * 2 - 0.04, 0.004, 0.012]} />
          <meshStandardMaterial
            ref={(m) => (strips.current[i] = m)}
            color="#fff1dc"
            emissive="#ffc98a"
            emissiveIntensity={0.5}
            toneMapped={false}
          />
        </mesh>
      ))}
      <pointLight ref={lightRef} position={[CX, 1.6, FRONT - 0.08]} color="#ffd2a1" intensity={0} distance={0.9} decay={2} />

      {/* general books */}
      <Books books={decorLow} />
      <Books books={decorTop} />

      {/* the three writing shelves */}
      {sections.map((s) => {
        const comp = compartments[SHELF_OF[s.id]]
        return (
          <group key={s.id}>
            <ShelfContents section={s} comp={comp} />
            <Label section={s} y={BOARDS[SHELF_OF[s.id]]} />
            <HitArea comp={comp} sectionId={s.id} />
          </group>
        )
      })}
      <HitArea comp={compartments[0]} sectionId="op-eds" />
      <HitArea comp={compartments[4]} sectionId="op-eds" />
    </group>
  )
}

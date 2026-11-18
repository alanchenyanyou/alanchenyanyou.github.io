import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { H, PAPERS, COLORS } from './layout'
import { makeLetterTexture, makeSoftShadowTexture } from './textures'
import { useInteractive } from './interaction'
import { useStore } from '../store'
import SketchMaterial from './sketch/SketchMaterial'

const W = PAPERS.w
const HT = W * 1.4142

function curledPlane() {
  const g = new THREE.PlaneGeometry(W, HT, 10, 14)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (W / 2) // -1..1
    const y = (p.getY(i) + HT / 2) / HT // 0 bottom .. 1 top
    // pinned at the top, the bottom edge lifts a little off the wall, corners most
    const lift = Math.pow(1 - y, 2.2) * (0.012 + 0.01 * x * x)
    p.setZ(i, lift)
  }
  g.computeVertexNormals()
  return g
}

function Sheet({ letter, x, index, hovered, visible }) {
  const group = useRef()
  const tex = useMemo(() => makeLetterTexture(letter), [letter])
  const geo = useMemo(() => curledPlane(), [])
  const shadowTex = useMemo(() => makeSoftShadowTexture(), [])
  const mat = useRef()
  const shadowMat = useRef()

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const lift = hovered ? 0.035 + Math.sin(t * 2.2 + index) * 0.004 : 0
    g.position.z = THREE.MathUtils.damp(g.position.z, -H + 0.006 + lift, 8, dt)
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, hovered ? (index ? 0.018 : -0.022) : 0, 8, dt)
    g.position.y = THREE.MathUtils.damp(g.position.y, PAPERS.y + (hovered ? 0.012 : 0), 8, dt)
    if (shadowMat.current) shadowMat.current.opacity = THREE.MathUtils.damp(shadowMat.current.opacity, visible ? (hovered ? 0.3 : 0.2) : 0, 8, dt)
  })

  useEffect(() => {
    if (!mat.current) return
    gsap.to(mat.current, {
      opacity: visible ? 1 : 0,
      duration: visible ? 0.6 : 0.12,
      delay: visible ? 0.55 : 0,
      ease: 'power2.out',
    })
  }, [visible])

  return (
    <>
      <mesh position={[x + 0.018, PAPERS.y - 0.028, -H + 0.002]} renderOrder={1}>
        <planeGeometry args={[W * 1.32, HT * 1.22]} />
        <meshBasicMaterial ref={shadowMat} map={shadowTex} transparent opacity={0.2} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={group} position={[x, PAPERS.y, -H + 0.006]} name={`paper-${letter}`}>
        <mesh geometry={geo} castShadow receiveShadow>
          <meshBasicMaterial ref={mat} map={tex} transparent side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh position={[0, HT / 2 - 0.028, 0.006]} castShadow>
          <sphereGeometry args={[0.0075, 16, 12]} />
          <SketchMaterial color={COLORS.brass} roughness={0.9} transparent opacity={visible ? 1 : 0} />
        </mesh>
      </group>
    </>
  )
}

export default function CVPapers() {
  const hovered = useStore((s) => s.hovered === 'cv')
  const focus = useStore((s) => s.focus)
  const register = useStore((s) => s.registerPaperRects)
  const handlers = useInteractive('cv')
  const { camera, size, scene } = useThree()
  const off = (W + PAPERS.gap) / 2
  const xs = [PAPERS.cx - off, PAPERS.cx + off]

  // Lets the DOM know where each sheet sits on screen, as a parallelogram (top-left, top-right, bottom-left)
  useEffect(() => {
    const v = new THREE.Vector3()
    const project = (obj, lx, ly) => {
      v.set(lx, ly, 0)
      obj.localToWorld(v)
      v.project(camera)
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height }
    }
    register(() =>
      ['C', 'V'].map((l) => {
        const obj = scene.getObjectByName(`paper-${l}`)
        if (!obj) return null
        obj.updateWorldMatrix(true, false)
        return {
          tl: project(obj, -W / 2, HT / 2),
          tr: project(obj, W / 2, HT / 2),
          bl: project(obj, -W / 2, -HT / 2),
        }
      })
    )
  }, [camera, size, scene, register])

  const visible = focus !== 'cv'
  return (
    <group {...handlers}>
      {/* generous invisible hit area so the sheets are easy to click */}
      <mesh position={[PAPERS.cx, PAPERS.y, -H + 0.03]}>
        <planeGeometry args={[W * 2 + PAPERS.gap + 0.1, HT + 0.1]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Sheet letter="C" x={xs[0]} index={0} hovered={hovered} visible={visible} />
      <Sheet letter="V" x={xs[1]} index={1} hovered={hovered} visible={visible} />
    </group>
  )
}

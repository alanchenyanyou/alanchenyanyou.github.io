import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { DESK, COLORS, H } from './layout'
import { makeScreenTexture } from './textures'
import { useInteractive } from './interaction'
import { useStore } from '../store'
import { profile } from '../content/profile'
import Steam from './Steam'

RectAreaLightUniformsLib.init()

const M = ({ color, roughness = 0.85, metalness = 0, ...rest }) => (
  <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} {...rest} />
)

function DeskFrame() {
  const { x, z, top, len, depth } = DESK
  const legH = top - 0.032
  const sides = [z - len / 2 + 0.07, z + len / 2 - 0.07]
  const t = 0.028
  return (
    <group>
      {sides.map((sz, i) => (
        <group key={i}>
          {[x - depth / 2 + 0.05, x + depth / 2 - 0.05].map((lx, j) => (
            <mesh key={j} position={[lx, legH / 2, sz]} castShadow>
              <boxGeometry args={[t, legH, t]} />
              <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
            </mesh>
          ))}
          <mesh position={[x, t / 2, sz]} castShadow>
            <boxGeometry args={[depth - 0.07, t, t]} />
            <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[x, legH - t / 2, sz]} castShadow>
            <boxGeometry args={[depth - 0.07, t, t]} />
            <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
          </mesh>
        </group>
      ))}
      {/* modesty rail along the wall */}
      <mesh position={[x - depth / 2 + 0.05, legH - 0.06, z]} castShadow>
        <boxGeometry args={[t, 0.06, len - 0.14]} />
        <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
      </mesh>
    </group>
  )
}

function Monitor() {
  const { z, top } = DESK
  const screen = useMemo(() => makeScreenTexture(profile.avatar), [])
  const matRef = useRef()
  const lightRef = useRef()
  const hovered = useStore((s) => s.hovered === 'about')
  const handlers = useInteractive('about')
  const mx = -H + 0.19
  const cy = top + 0.35

  useEffect(() => {
    lightRef.current?.lookAt(5, cy, z)
  }, [cy, z])

  useFrame((_, dt) => {
    if (!matRef.current) return
    const target = hovered ? 1.12 : 0.96
    const c = matRef.current.color
    const v = THREE.MathUtils.damp(c.r, target, 6, dt)
    c.setScalar(v)
  })

  return (
    <group>
      {/* base + neck */}
      <mesh position={[mx + 0.02, top + 0.006, z]} castShadow receiveShadow>
        <boxGeometry args={[0.17, 0.012, 0.22]} />
        <M color="#d9d6d1" roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh position={[mx - 0.03, top + 0.13, z]} rotation={[0, 0, -0.12]} castShadow>
        <boxGeometry args={[0.022, 0.25, 0.06]} />
        <M color="#d9d6d1" roughness={0.35} metalness={0.6} />
      </mesh>
      {/* body */}
      <group {...handlers}>
        <mesh position={[mx, cy, z]} castShadow>
          <boxGeometry args={[0.024, 0.385, 0.645]} />
          <M color="#1d1c1b" roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh position={[mx + 0.0125, cy + 0.008, z]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.615, 0.346]} />
          <meshBasicMaterial ref={matRef} map={screen} toneMapped={false} />
        </mesh>
      </group>
      {/* warm backlight on the wall behind the monitor */}
      <pointLight position={[-H + 0.07, cy, z]} color="#ffa25c" intensity={0.9} distance={1.5} decay={2} />
      <rectAreaLight ref={lightRef} position={[mx + 0.03, cy, z]} width={0.6} height={0.34} color="#f7e4cf" intensity={2.2} />
    </group>
  )
}

function Mug({ position }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.0475, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.04, 0.037, 0.095, 40, 1, true]} />
        <M color="#f1ece5" roughness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.002, 0]} receiveShadow>
        <cylinderGeometry args={[0.037, 0.037, 0.004, 32]} />
        <M color="#f1ece5" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.082, 0]}>
        <cylinderGeometry args={[0.038, 0.038, 0.003, 32]} />
        <M color="#2e1b10" roughness={0.15} />
      </mesh>
      {/* handle sticks out to the side so it reads in profile */}
      <group position={[0.028, 0.05, -0.028]} rotation={[0, Math.PI / 4, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
          <torusGeometry args={[0.024, 0.0065, 12, 24, Math.PI]} />
          <M color="#f1ece5" roughness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

function Chair({ position, rotation = 0 }) {
  const legs = [
    [-0.18, -0.17],
    [0.18, -0.17],
    [-0.18, 0.17],
    [0.18, 0.17],
  ]
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.455, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.03, 0.42]} />
        <M color={COLORS.walnut} roughness={0.6} />
      </mesh>
      {legs.map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.22, lz]} castShadow>
          <cylinderGeometry args={[0.013, 0.01, 0.44, 12]} />
          <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      {[-0.18, 0.18].map((lx, i) => (
        <mesh key={i} position={[lx, 0.62, -0.19]} rotation={[-0.08, 0, 0]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 0.33, 10]} />
          <M color={COLORS.steel} roughness={0.5} metalness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 0.75, -0.205]} rotation={[-0.1, 0, 0]} castShadow>
        <boxGeometry args={[0.43, 0.12, 0.022]} />
        <M color={COLORS.walnut} roughness={0.6} />
      </mesh>
    </group>
  )
}

export { Chair }

export default function Desk() {
  const { x, z, top, len, depth } = DESK
  return (
    <group>
      <mesh position={[x, top - 0.016, z]} castShadow receiveShadow>
        <boxGeometry args={[depth, 0.032, len]} />
        <M color={COLORS.deskTop} roughness={0.55} />
      </mesh>
      <DeskFrame />
      <Monitor />
      {/* keyboard + mouse */}
      <mesh position={[x + 0.2, top + 0.006, z]} castShadow receiveShadow>
        <boxGeometry args={[0.13, 0.012, 0.4]} />
        <M color="#e4e0da" roughness={0.6} />
      </mesh>
      <mesh position={[x + 0.205, top + 0.0125, z]} receiveShadow>
        <boxGeometry args={[0.105, 0.002, 0.37]} />
        <M color="#cfcac2" roughness={0.7} />
      </mesh>
      <mesh position={[x + 0.21, top + 0.009, z - 0.32]} castShadow>
        <boxGeometry args={[0.1, 0.018, 0.058]} />
        <M color="#e4e0da" roughness={0.5} />
      </mesh>
      {/* notebook + pen */}
      <group position={[x + 0.02, top, z - 0.58]} rotation={[0, 0.22, 0]}>
        <mesh position={[0, 0.008, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.21, 0.016, 0.15]} />
          <M color="#2f3b37" roughness={0.8} />
        </mesh>
        <mesh position={[0.02, 0.021, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.004, 0.004, 0.14, 8]} />
          <M color={COLORS.brass} roughness={0.35} metalness={0.8} />
        </mesh>
      </group>
      <Mug position={[x - 0.16, top, z + 0.5]} />
      <Steam position={[x - 0.16, top + 0.088, z + 0.5]} scale={[0.085, 0.07, 0.085]} />
      <Chair position={[x + 0.6, 0, z + 0.04]} rotation={-Math.PI / 2 + 0.22} />
    </group>
  )
}

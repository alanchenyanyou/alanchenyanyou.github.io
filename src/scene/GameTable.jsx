import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { TABLE, COLORS } from './layout'
import { makeRugTexture, rng } from './textures'
import { useInteractive } from './interaction'
import { useStore } from '../store'
import { games } from '../content/profile'
import { Chair } from './Desk'

const CUBE_COLORS = ['#2c4f8c', '#b2312b', '#5f6f7f', '#d0a63a']

function GameBox({ hovered }) {
  const cover = useTexture(games.cover)
  cover.colorSpace = THREE.SRGBColorSpace
  cover.anisotropy = 16
  const lid = useRef()
  const side = '#1d3a40'
  const B = 0.3
  const D = 0.072
  useFrame((state, dt) => {
    if (!lid.current) return
    const t = state.clock.elapsedTime
    lid.current.position.y = THREE.MathUtils.damp(lid.current.position.y, hovered ? 0.05 + Math.sin(t * 2) * 0.004 : 0, 7, dt)
    lid.current.rotation.z = THREE.MathUtils.damp(lid.current.rotation.z, hovered ? 0.06 : 0, 7, dt)
  })
  return (
    <group>
      {/* bottom tray */}
      <mesh position={[0, D * 0.42, 0]} castShadow receiveShadow>
        <boxGeometry args={[B - 0.004, D * 0.84, B - 0.004]} />
        <meshStandardMaterial color="#e9e3d8" roughness={0.8} />
      </mesh>
      {/* lid */}
      <group ref={lid}>
        <mesh position={[0, D * 0.62, 0]} castShadow receiveShadow>
          <boxGeometry args={[B, D * 0.76, B]} />
          <meshStandardMaterial attach="material-0" color={side} roughness={0.55} />
          <meshStandardMaterial attach="material-1" color={side} roughness={0.55} />
          <meshStandardMaterial attach="material-2" map={cover} roughness={0.45} />
          <meshStandardMaterial attach="material-3" color={side} roughness={0.55} />
          <meshStandardMaterial attach="material-4" color={side} roughness={0.55} />
          <meshStandardMaterial attach="material-5" color={side} roughness={0.55} />
        </mesh>
      </group>
    </group>
  )
}

function Pieces() {
  const cubes = useMemo(() => {
    const r = rng(77)
    return Array.from({ length: 14 }, (_, i) => {
      const a = r() * Math.PI * 2
      const d = 0.24 + r() * 0.12
      return {
        pos: [Math.cos(a) * d, 0.007, Math.sin(a) * d],
        rot: r() * Math.PI,
        color: CUBE_COLORS[i % CUBE_COLORS.length],
      }
    }).filter((c) => !(c.pos[0] > 0.1 && c.pos[2] > 0.1)) // keep the camera-facing corner clear
  }, [])
  return (
    <group>
      {cubes.map((c, i) => (
        <mesh key={i} position={c.pos} rotation={[0, c.rot, 0]} castShadow>
          <boxGeometry args={[0.014, 0.014, 0.014]} />
          <meshStandardMaterial color={c.color} roughness={0.5} />
        </mesh>
      ))}
      {[
        [-0.27, 0.0, -0.05, 0.3],
        [-0.2, 0.0, -0.22, -0.2],
      ].map(([x, , z, ry], i) => (
        <mesh key={i} position={[x, 0.006, z]} rotation={[0, ry, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.063, 0.012, 0.088]} />
          <meshStandardMaterial color={i ? '#e8e1d3' : '#1d3a40'} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

export default function GameTable() {
  const { x, z, size, top } = TABLE
  const rug = useMemo(() => makeRugTexture(), [])
  const hovered = useStore((s) => s.hovered === 'games')
  const handlers = useInteractive('games')
  const legH = top - 0.04
  const inset = size / 2 - 0.06

  return (
    <group>
      <mesh position={[x - 0.1, 0.016, z - 0.05]} receiveShadow>
        <boxGeometry args={[2.0, 0.008, 1.6]} />
        <meshStandardMaterial map={rug} roughness={1} />
      </mesh>

      <group {...handlers}>
        <group position={[x, 0, z]}>
          <mesh position={[0, top - 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[size, 0.04, size]} />
            <meshStandardMaterial color={COLORS.walnut} roughness={0.5} />
          </mesh>
          <mesh position={[0, top + 0.0012, 0]} receiveShadow>
            <boxGeometry args={[size - 0.1, 0.003, size - 0.1]} />
            <meshStandardMaterial color={COLORS.felt} roughness={1} />
          </mesh>
          {/* apron */}
          {[0, 1, 2, 3].map((i) => (
            <mesh
              key={i}
              position={[i < 2 ? (i ? 1 : -1) * (inset - 0.01) : 0, top - 0.075, i >= 2 ? (i === 3 ? 1 : -1) * (inset - 0.01) : 0]}
              castShadow
            >
              <boxGeometry args={i < 2 ? [0.02, 0.07, size - 0.14] : [size - 0.14, 0.07, 0.02]} />
              <meshStandardMaterial color={COLORS.walnutDark} roughness={0.55} />
            </mesh>
          ))}
          {[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([sx, sz], i) => (
            <mesh key={i} position={[sx * inset, legH / 2, sz * inset]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <cylinderGeometry args={[0.03, 0.019, legH, 4]} />
              <meshStandardMaterial color={COLORS.walnutDark} roughness={0.55} />
            </mesh>
          ))}
          <group position={[-0.02, top + 0.003, 0.0]} rotation={[0, Math.PI / 4 - 0.14, 0]}>
            <GameBox hovered={hovered} />
          </group>
          <group position={[0, top + 0.003, 0]}>
            <Pieces />
          </group>
        </group>
      </group>

      <Chair position={[x - 0.66, 0, z + 0.02]} rotation={Math.PI / 2 + 0.12} />
      <Chair position={[x + 0.04, 0, z - 0.66]} rotation={-0.1} />
    </group>
  )
}

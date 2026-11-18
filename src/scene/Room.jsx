import { useMemo } from 'react'
import { H, WALL_H, WALL_T, SLAB, COLORS } from './layout'
import { makeWoodTexture } from './textures'
import SketchMaterial from './sketch/SketchMaterial'

function Box({ args, position, color, roughness = 0.92, cast = true, receive = true, ...rest }) {
  return (
    <mesh position={position} castShadow={cast} receiveShadow={receive} {...rest}>
      <boxGeometry args={args} />
      <SketchMaterial color={color} roughness={roughness} />
    </mesh>
  )
}

export default function Room() {
  const wood = useMemo(() => makeWoodTexture(), [])
  const outer = H + WALL_T
  const span = H * 2 + WALL_T

  return (
    <group>
      {/* base slab */}
      <Box
        args={[span, SLAB, span]}
        position={[-WALL_T / 2, -SLAB / 2, -WALL_T / 2]}
        color={COLORS.slab}
        cast={false}
      />
      {/* oak floor, inset a few millimetres from the front edges */}
      <mesh name="floor" position={[-0.015, 0.006, -0.015]} receiveShadow>
        <boxGeometry args={[H * 2 - 0.03, 0.012, H * 2 - 0.03]} />
        <SketchMaterial map={wood} roughness={0.9} metalness={0} />
      </mesh>

      {/* left wall (x = -H) */}
      <Box
        args={[WALL_T, WALL_H + SLAB, span]}
        position={[-H - WALL_T / 2, (WALL_H - SLAB) / 2, -WALL_T / 2]}
        color={COLORS.wall}
      />
      {/* right wall (z = -H) */}
      <Box
        args={[H * 2, WALL_H + SLAB, WALL_T]}
        position={[0, (WALL_H - SLAB) / 2, -H - WALL_T / 2]}
        color={COLORS.wall}
      />
      {/* a lighter cap on the wall tops, like the cut edge of a model */}
      <Box args={[WALL_T, 0.004, span]} position={[-H - WALL_T / 2, WALL_H + 0.002, -WALL_T / 2]} color={COLORS.wallEdge} cast={false} />
      <Box args={[H * 2, 0.004, WALL_T]} position={[0, WALL_H + 0.002, -outer + WALL_T / 2]} color={COLORS.wallEdge} cast={false} />

      {/* skirting */}
      <Box args={[0.014, 0.075, H * 2]} position={[-H + 0.007, 0.0375 + 0.012, 0]} color={COLORS.skirting} cast={false} />
      <Box args={[H * 2, 0.075, 0.014]} position={[0, 0.0375 + 0.012, -H + 0.007]} color={COLORS.skirting} cast={false} />
    </group>
  )
}

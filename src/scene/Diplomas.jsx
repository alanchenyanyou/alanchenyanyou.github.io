import { useMemo } from 'react'
import { H } from './layout'
import { makeLogoPlateTexture } from './textures'
import SketchMaterial from './sketch/SketchMaterial'

// Landscape frames for the two official university lockups.
const W = 1.1
const HT = 0.68

function Frame({ z, y, src, tilt }) {
  const tex = useMemo(() => makeLogoPlateTexture(src), [src])
  return (
    <group position={[-H + 0.018, y, z]} rotation={[0, Math.PI / 2, tilt]}>
      {/* dark frame edge sits proud of the computer wall; the print is paper */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.055, HT + 0.055, 0.024]} />
        <SketchMaterial color="#4a4238" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.018]}>
        <planeGeometry args={[W, HT]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* a small nail and the suggestion of a hanging wire */}
      <mesh position={[0, HT / 2 + 0.065, 0.002]}>
        <sphereGeometry args={[0.009, 12, 10]} />
        <SketchMaterial color="#6f665a" roughness={0.9} />
      </mesh>
      <mesh position={[-W / 2 + 0.07, HT / 2 + 0.03, 0.002]} rotation={[0, 0, 0.38]}>
        <planeGeometry args={[0.005, 0.15]} />
        <meshBasicMaterial color="#3a342b" />
      </mesh>
      <mesh position={[W / 2 - 0.07, HT / 2 + 0.03, 0.002]} rotation={[0, 0, -0.38]}>
        <planeGeometry args={[0.005, 0.15]} />
        <meshBasicMaterial color="#3a342b" />
      </mesh>
    </group>
  )
}

// University of London and NUS-LKYSPP, on the wall the computer sits against.
export default function Diplomas() {
  return (
    <group>
      <Frame z={-0.95} y={2.05} src="/images/uol-logo-tight.png" tilt={-0.006} />
      <Frame z={0.20} y={2.05} src="/images/nus-logo-tight.png" tilt={0.008} />
    </group>
  )
}

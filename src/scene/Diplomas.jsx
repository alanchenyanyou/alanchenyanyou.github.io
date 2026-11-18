import { useMemo } from 'react'
import { H } from './layout'
import { makeCrestTexture } from './textures'
import SketchMaterial from './sketch/SketchMaterial'

const W = 0.56
const HT = 0.718

function Frame({ x, y, school, tilt }) {
  const tex = useMemo(() => makeCrestTexture(school), [school])
  return (
    <group position={[x, y, -H + 0.018]} rotation={[0, 0, tilt]}>
      {/* the dark frame edge sits proud of the wall; the crest is flat paper */}
      <mesh position={[0, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.055, HT + 0.055, 0.024]} />
        <SketchMaterial color="#4a4238" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.014]}>
        <planeGeometry args={[W, HT]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      {/* a small nail and the suggestion of a hanging wire */}
      <mesh position={[0, HT / 2 + 0.075, 0.002]}>
        <sphereGeometry args={[0.009, 12, 10]} />
        <SketchMaterial color="#6f665a" roughness={0.9} />
      </mesh>
      <mesh position={[-W / 2 + 0.07, HT / 2 + 0.035, 0.002]} rotation={[0, 0, 0.38]}>
        <planeGeometry args={[0.005, 0.18]} />
        <meshBasicMaterial color="#3a342b" />
      </mesh>
      <mesh position={[W / 2 - 0.07, HT / 2 + 0.035, 0.002]} rotation={[0, 0, -0.38]}>
        <planeGeometry args={[0.005, 0.18]} />
        <meshBasicMaterial color="#3a342b" />
      </mesh>
    </group>
  )
}

// Two crests on the wall the monitor faces: University of London and NUS-LKYSPP.
export default function Diplomas() {
  return (
    <group>
      <Frame x={-0.43} y={2.50} school="uol" tilt={-0.008} />
      <Frame x={0.11} y={2.50} school="nus" tilt={0.01} />
    </group>
  )
}

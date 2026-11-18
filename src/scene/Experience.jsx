import { Suspense, useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { SoftShadows, Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { COLORS } from './layout'
import Room from './Room'
import Desk from './Desk'
import Bookcase from './Bookcase'
import CVPapers from './CVPapers'
import GameTable from './GameTable'
import CameraRig from './CameraRig'
import { useStore } from '../store'

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff6ec', '#a88f78', 0.55]} />
      <ambientLight intensity={0.08} color="#f3e9ff" />
      <directionalLight
        position={[2.6, 7.4, 5.4]}
        intensity={2.9}
        color="#fff0df"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.015}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={1}
        shadow-camera-far={20}
      />
      {/* a low, warm fill from the front-left so the right wall is not flat */}
      <directionalLight position={[-1, 3, 6]} intensity={0.35} color="#ffd9b8" />
      {/* a soft pool of light on the wall where the two sheets hang */}
      <WallSpot />
    </>
  )
}

// The spot's target has to live in the scene graph for its direction to update.
function WallSpot() {
  const target = useMemo(() => new THREE.Object3D(), [])
  return (
    <>
      <primitive object={target} position={[-0.85, 1.35, -2.2]} />
      <spotLight
        target={target}
        position={[0.6, 3.6, 1.2]}
        angle={0.55}
        penumbra={1}
        intensity={14}
        distance={8}
        decay={1.6}
        color="#ffe0b8"
      />
    </>
  )
}

// Mounted inside <Suspense>, so it only runs once every texture has arrived.
function ReadyWatcher() {
  const setReady = useStore((s) => s.setReady)
  useEffect(() => {
    const t = setTimeout(setReady, 350)
    return () => clearTimeout(t)
  }, [setReady])
  return null
}

export default function Experience() {
  const close = useStore((s) => s.close)
  const small = typeof window !== 'undefined' && window.innerWidth < 760
  return (
    <Canvas
      orthographic
      shadows
      dpr={[1, 2]}
      camera={{ position: [20, 14, 20], zoom: 100, near: 0.1, far: 80 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.NoToneMapping
        scene.background = new THREE.Color(COLORS.background)
      }}
      onPointerMissed={() => {
        if (useStore.getState().focus && !useStore.getState().reading) close()
      }}
    >
      <SoftShadows size={22} samples={14} focus={0.6} />
      <Lights />
      <Environment resolution={128} environmentIntensity={0.25}>
        <Lightformer form="rect" intensity={2} position={[4, 4, 4]} scale={[6, 4, 1]} color="#fff3e6" />
        <Lightformer form="rect" intensity={0.8} position={[-4, 2, 3]} scale={[4, 3, 1]} color="#ffe2c4" />
      </Environment>
      <CameraRig />
      <Suspense fallback={null}>
        <Room />
        <Desk />
        <Bookcase />
        <CVPapers />
        <GameTable />
        <ReadyWatcher />
      </Suspense>
      <EffectComposer multisampling={small ? 0 : 4} enableNormalPass={false}>
        <N8AO aoRadius={0.35} distanceFalloff={0.6} intensity={2.4} color="#3b2a1e" halfRes={small} quality={small ? 'low' : 'medium'} />
        <Bloom luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.45} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.32} darkness={0.32} />
      </EffectComposer>
    </Canvas>
  )
}

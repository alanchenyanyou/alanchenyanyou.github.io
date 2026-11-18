import { Suspense, useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { Canvas } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import * as THREE from 'three'
import Room from './Room'
import Desk from './Desk'
import Bookcase from './Bookcase'
import CVPapers from './CVPapers'
import Diplomas from './Diplomas'
import GameTable from './GameTable'
import CameraRig from './CameraRig'
import SketchPipeline from './sketch/SketchPipeline'
import { COLOR } from './sketch/palette'
import { useStore } from '../store'

// A single light does two jobs: it gives the hatching shader a direction to
// read, and it casts the one shadow map that later becomes drawn shadow lines.
function KeyLight() {
  return (
    <directionalLight
      position={[2.6, 7.4, 5.4]}
      intensity={2.2}
      color="#fff4e6"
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
  )
}

// The hatch shader samples the single directional shadow map, so every opaque
// surface should be a receiver. Doing it once, after everything is mounted,
// avoids touching every mesh declaration.
function ShadowReceivers() {
  const scene = useThree((s) => s.scene)
  const ready = useStore((s) => s.ready)
  useEffect(() => {
    if (!ready) return
    scene.traverse((object) => {
      if (!object.isMesh || !object.material) return
      const mats = Array.isArray(object.material) ? object.material : [object.material]
      if (mats.some((m) => m.transparent)) return
      object.receiveShadow = true
    })
  }, [scene, ready])
  return null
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
      dpr={small ? [1, 1.5] : [1, 2]}
      camera={{ position: [20, 14, 20], zoom: 100, near: 0.1, far: 80 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.NoToneMapping
        gl.shadowMap.type = THREE.PCFShadowMap
        scene.background = COLOR.paper.clone()
      }}
      onPointerMissed={() => {
        if (useStore.getState().focus && !useStore.getState().reading) close()
      }}
    >
      <KeyLight />
      <CameraRig />
      <Suspense fallback={null}>
        <Room />
        <Desk />
        <Bookcase />
        <CVPapers />
        <Diplomas />
        <GameTable />
        <ReadyWatcher />
        <ShadowReceivers />
      </Suspense>
      <EffectComposer multisampling={0} enableNormalPass={false}>
        <SketchPipeline />
      </EffectComposer>
    </Canvas>
  )
}

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { makeNoiseTexture } from './textures'

const vertex = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNoise;
  varying vec2 vUv;
  vec2 rot(vec2 v, float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c) * v; }
  void main() {
    vec3 p = position;
    float twist = texture2D(uNoise, vec2(0.5, uv.y * 0.2 - uTime * 0.005)).r;
    p.xz = rot(p.xz, twist * 10.0);
    vec2 wind = vec2(
      texture2D(uNoise, vec2(0.25, uTime * 0.01)).r - 0.5,
      texture2D(uNoise, vec2(0.75, uTime * 0.01)).r - 0.5
    );
    p.xz += wind * pow(uv.y, 2.0) * 1.6;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const fragment = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNoise;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 suv = vUv;
    suv.x *= 0.5;
    suv.y *= 0.3;
    suv.y -= uTime * 0.03;
    float smoke = texture2D(uNoise, suv).r;
    smoke = smoothstep(0.38, 1.0, smoke);
    smoke *= smoothstep(0.0, 0.1, vUv.x);
    smoke *= smoothstep(1.0, 0.9, vUv.x);
    smoke *= smoothstep(0.0, 0.12, vUv.y);
    smoke *= smoothstep(1.0, 0.4, vUv.y);
    gl_FragColor = vec4(uColor, smoke * uOpacity);
  }
`

// A thin wisp of steam. The plane is 1 x 4 units in its own space and scaled down.
export default function Steam({ position, scale = 0.06, yaw = Math.PI / 4 }) {
  const mat = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNoise: { value: makeNoiseTexture() },
      uColor: { value: new THREE.Color('#fbf3ea') },
      uOpacity: { value: 1.0 },
    }),
    []
  )
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 4, 16, 64)
    g.translate(0, 2, 0)
    return g
  }, [])
  useFrame((_, dt) => {
    uniforms.uTime.value += dt
  })
  return (
    <mesh position={position} rotation={[0, yaw, 0]} scale={scale} geometry={geo} renderOrder={10}>
      <shaderMaterial
        ref={mat}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

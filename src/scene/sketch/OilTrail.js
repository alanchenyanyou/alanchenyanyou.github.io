import {
  Color,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  WebGLRenderTarget,
} from 'three'

// A tiny feedback buffer that remembers where the pointer has been, fades the
// mark back towards black, and draws the current movement as a capsule. The
// sketch effect samples this as a mask; the colour itself is added there.
const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const fragmentShader = /* glsl */ `
uniform sampler2D uPrev;
uniform vec2 uPointer;
uniform vec2 uPointerPrev;
uniform float uActive;
uniform float uFade;
uniform float uRadius;
uniform float uAspect;
varying vec2 vUv;

float trailHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float trailNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = trailHash(i);
  float b = trailHash(i + vec2(1.0, 0.0));
  float c = trailHash(i + vec2(0.0, 1.0));
  float d = trailHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float trailSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  float old = texture2D(uPrev, vUv).r * uFade;
  vec2 asp = vec2(uAspect, 1.0);
  vec2 a = uPointerPrev * asp;
  vec2 b = uPointer * asp;
  float dist = trailSegment(vUv * asp, a, b);

  // A slightly ragged brush tip. The colour and iridescence live in the sketch
  // effect; this buffer only records where the brush has been.
  float shape = trailNoise(vUv * vec2(190.0, 110.0) + 3.0);
  float radius = uRadius * (0.82 + 0.30 * shape);
  float edge = dist / max(radius, 0.00001);
  float dab = 1.0 - smoothstep(0.55, 1.05, edge);
  float bristle = trailNoise(vUv * vec2(520.0, 300.0) + 7.0);
  dab *= mix(1.0, 0.55 + 0.45 * bristle, smoothstep(0.55, 1.0, edge));

  float value = max(old, dab * uActive);
  gl_FragColor = vec4(value, value, value, 1.0);
}
`

const WIDTH = 640
const HEIGHT = 360

export default class OilTrail {
  constructor() {
    this.read = this.makeTarget()
    this.write = this.makeTarget()
    this.initialised = false

    this.material = new ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uPointer: { value: new Vector2(0.5, 0.5) },
        uPointerPrev: { value: new Vector2(0.5, 0.5) },
        uActive: { value: 0 },
        uFade: { value: 1 },
        uRadius: { value: 0.04 },
        uAspect: { value: 16 / 9 },
      },
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      blending: NoBlending,
      toneMapped: false,
    })

    this.scene = new Scene()
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.geometry = new PlaneGeometry(2, 2)
    this.quad = new Mesh(this.geometry, this.material)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  makeTarget() {
    const target = new WebGLRenderTarget(WIDTH, HEIGHT, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      format: RGBAFormat,
      type: UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    })
    target.texture.generateMipmaps = false
    return target
  }

  update(renderer, { pointer, previous, active, radius, aspect, dt }) {
    if (!this.initialised) {
      const previousTarget = renderer.getRenderTarget()
      const previousClear = renderer.getClearColor(new Color())
      const previousAlpha = renderer.getClearAlpha()
      renderer.setClearColor(0x000000, 1)
      renderer.setRenderTarget(this.read)
      renderer.clear(true, false, false)
      renderer.setRenderTarget(this.write)
      renderer.clear(true, false, false)
      renderer.setRenderTarget(previousTarget)
      renderer.setClearColor(previousClear, previousAlpha)
      this.initialised = true
    }

    const uniforms = this.material.uniforms
    uniforms.uPrev.value = this.read.texture
    uniforms.uPointer.value = pointer
    uniforms.uPointerPrev.value = previous
    uniforms.uActive.value = active
    uniforms.uFade.value = Math.exp(-Math.min(Math.max(Number.isFinite(dt) ? dt : 0.016, 0), 0.1) / 1.8)
    uniforms.uRadius.value = radius
    uniforms.uAspect.value = aspect

    const previousTarget = renderer.getRenderTarget()
    const previousAutoClear = renderer.autoClear
    renderer.autoClear = false
    renderer.setRenderTarget(this.write)
    renderer.render(this.scene, this.camera)
    renderer.setRenderTarget(previousTarget)
    renderer.autoClear = previousAutoClear

    // Return the previous frame's texture, not the one just written. Sampling
    // the target written this frame forces a read-after-write sync that costs
    // far more than the tiny offscreen pass; a one-frame delay is invisible.
    const displayed = this.read.texture
    const oldRead = this.read
    this.read = this.write
    this.write = oldRead
    return displayed
  }

  dispose() {
    this.read?.dispose()
    this.write?.dispose()
    this.material?.dispose()
    this.geometry?.dispose()
  }
}

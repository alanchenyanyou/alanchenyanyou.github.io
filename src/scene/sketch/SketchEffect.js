import { BlendFunction, Effect } from 'postprocessing'
import { Uniform, Vector2 } from 'three'
import { COLOR } from './palette'

// One composite full-screen effect: paper grain, a soft page vignette, ink
// contours traced from the normal/depth buffers, and a small colour lens under
// the pointer that reveals the room's original pigments and textures. One
// extra scene render is used for normal/depth, plus a cheap colour pass only
// while the pointer is over the sheet.
const fragmentShader = /* glsl */ `
uniform sampler2D uNormal;
uniform sampler2D uDepth;
uniform sampler2D uColorRoom;
uniform vec2 uPointer;
uniform float uRevealRadius;
uniform float uRevealAmount;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform float uLineWidth;
uniform float uJitter;
uniform float uGrain;
uniform float uVignette;
uniform float uBoil;
uniform float uPixelRatio;



float skHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float skNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skHash(i);
  float b = skHash(i + vec2(1.0, 0.0));
  float c = skHash(i + vec2(0.0, 1.0));
  float d = skHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float skFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) {
    v += a * skNoise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

float skDepth(vec2 uv) {
  return texture2D(uDepth, uv).x;
}

vec3 skNormal(vec2 uv) {
  return normalize(texture2D(uNormal, uv).xyz * 2.0 - 1.0);
}


float skSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}

// Sobel on normal + depth. Raw normalized depth is deliberate: linearising it
// over the whole camera range amplifies the gentle slope of the floor until
// the entire room reads as an edge. A Laplacian term catches small depth steps
// without being fooled by broad, angled planes.
vec2 skEdges(vec2 uv, vec2 r) {
  float dTL = skDepth(uv + vec2(-r.x, r.y));
  float dT  = skDepth(uv + vec2(0.0, r.y));
  float dTR = skDepth(uv + vec2(r.x, r.y));
  float dL  = skDepth(uv + vec2(-r.x, 0.0));
  float dR  = skDepth(uv + vec2(r.x, 0.0));
  float dBL = skDepth(uv + vec2(-r.x, -r.y));
  float dB  = skDepth(uv + vec2(0.0, -r.y));
  float dBR = skDepth(uv + vec2(r.x, -r.y));

  float gxD = (dTR + 2.0 * dR + dBR) - (dTL + 2.0 * dL + dBL);
  float gyD = (dBL + 2.0 * dB + dBR) - (dTL + 2.0 * dT + dTR);
  float depthGrad = sqrt(gxD * gxD + gyD * gyD);
  float laplace = abs(8.0 * skDepth(uv) - (dTL + dT + dTR + dL + dR + dBL + dB + dBR));
  float depthEdge = max(
    smoothstep(0.0015, 0.0060, depthGrad),
    smoothstep(0.0040, 0.0140, laplace)
  );

  vec3 nTL = skNormal(uv + vec2(-r.x, r.y));
  vec3 nT  = skNormal(uv + vec2(0.0, r.y));
  vec3 nTR = skNormal(uv + vec2(r.x, r.y));
  vec3 nL  = skNormal(uv + vec2(-r.x, 0.0));
  vec3 nR  = skNormal(uv + vec2(r.x, 0.0));
  vec3 nBL = skNormal(uv + vec2(-r.x, -r.y));
  vec3 nB  = skNormal(uv + vec2(0.0, -r.y));
  vec3 nBR = skNormal(uv + vec2(r.x, -r.y));

  vec3 gxN = (nTR + 2.0 * nR + nBR) - (nTL + 2.0 * nL + nBL);
  vec3 gyN = (nBL + 2.0 * nB + nBR) - (nTL + 2.0 * nT + nTR);
  float normalGrad = length(gxN) + length(gyN);
  float normalEdge = smoothstep(0.45, 1.55, normalGrad);

  return vec2(depthEdge, normalEdge);
}

float skContour(vec2 uv, vec2 r) {
  vec2 e = skEdges(uv, r);
  return max(e.x, e.y);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 px = texelSize * uPixelRatio;

  // Hand-drawn wobble: a very low-frequency displacement of the contour
  // samples only. The image itself stays still, so the lines meander slightly
  // while the paper and objects keep their place.
  float seed = uBoil > 0.5 ? floor(time * 5.0) * 19.7 : 0.0;
  vec2 noiseUv = uv * resolution / 78.0;
  vec2 wobble = (vec2(skNoise(noiseUv + seed), skNoise(noiseUv + vec2(31.7, 17.3) + seed)) - 0.5)
    * 2.0 * (uJitter * uPixelRatio) * texelSize;
  vec2 euv = uv + wobble;

  float line = skContour(euv, px * uLineWidth);
  float pressure = 0.72 + 0.36 * skFbm(uv * resolution / 340.0 + seed);
  line = clamp(line * pressure, 0.0, 1.0);

  // The materials already paint paper, ink hatching and the deliberate colour
  // exceptions (portrait screen, game box, logo plates). The effect only
  // unifies them with a whisper of paper, then adds tooth and grain.
  vec3 base = mix(inputColor.rgb, uPaper, 0.035);

  // Paper: fine tooth, a few broad fibres, and a slow mottle.
  vec2 p = uv * resolution;
  float tooth = skHash(floor(p * 0.75));
  float tooth2 = skHash(floor(p * 0.33) + 11.0);
  float fibre = skNoise(vec2(p.x * 0.018, p.y * 0.0045) + 4.0);
  float mottle = skFbm(uv * 4.0 + 2.0);
  float paperTexture =
    (tooth - 0.5) * 0.055 +
    (tooth2 - 0.5) * 0.03 +
    (fibre - 0.5) * 0.035 +
    (mottle - 0.5) * 0.04;
  base *= 1.0 + paperTexture * uGrain;

  float vig = smoothstep(0.32, 0.98, length((uv - 0.5) * vec2(resolution.x / resolution.y, 1.0) * 1.25));
  base *= 1.0 - uVignette * vig;

  // Where the pointer is, the monochrome drawing gives way to the original
  // coloured room. The lens is deliberately small and fixed to the cursor; it
  // leaves no trail, so leaving the area restores the ink drawing.
  if (uRevealAmount > 0.002) {
    vec2 p = (uv - uPointer) * vec2(resolution.x / resolution.y, 1.0);
    float d = length(p);
    float shape = skFbm(uv * resolution / 70.0 + 21.0);
    float radius = uRevealRadius * (0.84 + 0.26 * shape);
    float edge = d / max(radius, 0.001);
    float mask = 1.0 - smoothstep(0.82, 1.04, edge);
    mask *= smoothstep(0.02, 0.30, mask * 0.80 + skFbm(uv * resolution / 24.0 + 4.0) * 0.40);
    mask *= uRevealAmount;
    vec3 colorRoom = texture2D(uColorRoom, uv).rgb;
    base = mix(base, colorRoom, clamp(mask * 0.98, 0.0, 1.0));
  }

  vec3 color = mix(base, uInk, clamp(line, 0.0, 1.0));
  outputColor = vec4(color, 1.0);
}
`

export class SketchEffect extends Effect {
  constructor({ normalPass }) {
    super('SketchEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['uNormal', new Uniform(null)],
        ['uDepth', new Uniform(null)],
        ['uPaper', new Uniform(COLOR.paper.clone())],
        ['uInk', new Uniform(COLOR.ink.clone())],
        ['uLineWidth', new Uniform(1.15)],
        ['uJitter', new Uniform(0.55)],
        ['uGrain', new Uniform(1.0)],
        ['uVignette', new Uniform(0.1)],
        ['uBoil', new Uniform(0.0)],
        ['uPixelRatio', new Uniform(1.0)],
        ['uColorRoom', new Uniform(null)],
        ['uPointer', new Uniform(new Vector2(0.5, 0.5))],
        ['uRevealRadius', new Uniform(0.14)],
        ['uRevealAmount', new Uniform(0.0)],
      ]),
    })

    this.normalPass = normalPass
    this.colorReveal = null
    this.camera = null
  }

  update(renderer) {
    if (!this.normalPass) return
    const uniforms = this.uniforms
    uniforms.get('uNormal').value = this.normalPass.texture
    uniforms.get('uDepth').value = this.normalPass.renderTarget.depthTexture
    uniforms.get('uPixelRatio').value = renderer.getPixelRatio()

    if (this.colorReveal && this.camera) {
      const amount = uniforms.get('uRevealAmount').value
      if (amount > 0.001) {
        const texture = this.colorReveal.update(renderer, this.camera, amount)
        if (texture) uniforms.get('uColorRoom').value = texture
      }
    }
  }

  dispose() {
    this.colorReveal?.dispose()
    this.colorReveal = null
    super.dispose?.()
  }
}

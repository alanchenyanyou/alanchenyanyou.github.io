import { BlendFunction, Effect } from 'postprocessing'
import { Uniform, Vector2 } from 'three'
import { COLOR } from './palette'

// One composite full-screen effect: paper grain + a soft page vignette + ink
// contours traced from the normal/depth buffers. It is deliberately the only
// post effect in the scene, so the beauty pass is rendered at most twice.
const fragmentShader = /* glsl */ `
uniform sampler2D uNormal;
uniform sampler2D uDepth;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform float uLineWidth;
uniform float uJitter;
uniform float uGrain;
uniform float uVignette;
uniform float uBoil;
uniform float uPixelRatio;
uniform vec2 uWashCenter;
uniform float uWashRadius;
uniform vec3 uWashColor;
uniform float uWashAmount;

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

  // The materials already paint paper, ink hatching and the two deliberate
  // colour exceptions (the portrait screen and the game box). The effect only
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

  // Watercolour bloom under the ink. Screen-space so it is cheap and always
  // sits on top of the paper, but the edge is shaped by noise so it reads as
  // pigment bleeding into the sheet rather than a soft circular decal.
  if (uWashAmount > 0.001) {
    vec2 washUv = vec2((uv.x - uWashCenter.x) * (resolution.x / resolution.y), uv.y - uWashCenter.y);
    float rad = length(washUv) / max(uWashRadius, 0.001);
    float ang = atan(washUv.y, washUv.x);
    float shape = skFbm(vec2(cos(ang), sin(ang)) * 2.3 + 17.0);
    float edge = 1.0 + (shape - 0.5) * 0.38;
    float d = rad / edge;
    float body = 1.0 - smoothstep(0.55, 1.0, d);
    float bleed = 1.0 - smoothstep(0.55, 1.28, d);
    float grainW = skNoise(uv * resolution / 2.2 + 5.0);
    float rim = smoothstep(0.55, 0.82, d) * (1.0 - smoothstep(0.82, 1.08, d));
    float blotch = skFbm(uv * 9.0 + 2.0);
    float mask = clamp(body * (0.58 + 0.42 * grainW) + bleed * 0.10 + rim * 0.28, 0.0, 1.0);
    mask *= 0.68 + 0.52 * blotch;
    mask *= 0.82 + 0.18 * tooth;
    float alpha = clamp(mask, 0.0, 1.0) * uWashAmount * 0.62;

    // Pigment tints the paper, while dark ink stays dark: a small watercolour
    // wash under a pen drawing, not an airbrushed colour overlay.
    float baseLum = dot(base, vec3(0.2126, 0.7152, 0.0722));
    vec3 pigment = uWashColor;
    float pigmentLum = dot(pigment, vec3(0.2126, 0.7152, 0.0722));
    float cool = smoothstep(0.0, 0.12, uWashColor.b - uWashColor.r);
    float boost = mix(1.15, 1.95, cool);
    pigment = clamp(mix(vec3(pigmentLum), pigment, boost), 0.0, 1.0);
    pigment *= 0.90 + 0.10 * grainW;
    vec3 tint = mix(base, pigment, 0.80);
    vec3 inkSafe = base * (0.55 + 0.45 * pigment);
    vec3 washed = mix(inkSafe, tint, smoothstep(0.08, 0.65, baseLum));
    base = mix(base, washed, alpha);
    // a little pooled pigment at the rim
    base = mix(base, base * pigment * 0.85, rim * uWashAmount * 0.25);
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
        ['uWashCenter', new Uniform(new Vector2(0.5, 0.5))],
        ['uWashRadius', new Uniform(0.12)],
        ['uWashColor', new Uniform(COLOR.ochre.clone())],
        ['uWashAmount', new Uniform(0.0)],
      ]),
    })

    this.normalPass = normalPass
  }

  update(renderer) {
    if (!this.normalPass) return
    const uniforms = this.uniforms
    uniforms.get('uNormal').value = this.normalPass.texture
    uniforms.get('uDepth').value = this.normalPass.renderTarget.depthTexture
    uniforms.get('uPixelRatio').value = renderer.getPixelRatio()
  }
}

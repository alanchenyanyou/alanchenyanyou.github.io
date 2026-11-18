import { BlendFunction, Effect } from 'postprocessing'
import { Matrix4, Uniform, Vector2 } from 'three'
import { COLOR, OIL } from './palette'

// One composite full-screen effect: paper grain, a soft page vignette, ink
// contours traced from the normal/depth buffers, and the oil-paint brush that
// follows the pointer. The colour is driven by world position (walls, floor,
// shelves, table) plus a chroma-preserving pass for the screen/game/logo
// surfaces. Only one extra scene render is needed (normal + depth).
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

uniform mat4 uInvProjection;
uniform mat4 uCameraWorld;

uniform vec2 uPointer;
uniform vec2 uPointerPrev;
uniform float uPointerAmount;
uniform float uPointerRadius;

uniform vec3 uOilWallWarm;
uniform vec3 uOilWallCool;
uniform vec3 uOilFloor;
uniform vec3 uOilWood;
uniform vec3 uOilRug;
uniform vec3 uOilSteel;
uniform vec3 uOilBookA;
uniform vec3 uOilBookB;
uniform vec3 uOilBookC;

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

vec3 skWorld(vec2 uv, float depth) {
  vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 view = uInvProjection * ndc;
  view /= view.w;
  return (uCameraWorld * vec4(view.xyz, 1.0)).xyz;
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

// A drawn room, coloured in by hand. The masks are based on world position and
// surface normal, so the pigment sticks to the walls, floor, shelves and table
// as the camera moves instead of sliding around in screen space.
vec3 skOilPaint(vec3 w, vec3 n, vec3 base, vec2 uv) {
  float nX = abs(n.x);
  float nY = abs(n.y);
  float nZ = abs(n.z);

  float wallL = 1.0 - smoothstep(-2.19, -2.10, w.x);
  float wallR = 1.0 - smoothstep(-2.19, -2.10, w.z);
  float floorM = 1.0 - smoothstep(0.018, 0.060, w.y);

  vec3 walls = mix(uOilWallWarm, uOilWallCool, wallR);
  vec3 pigment = uOilWood;

  // The bookcase: walnut carcass, books picked from a small worn-cloth palette.
  float inCase =
    smoothstep(0.58, 0.72, w.x) *
    smoothstep(-1.80, -1.92, w.z) *
    smoothstep(0.40, 0.55, w.y) *
    (1.0 - smoothstep(2.28, 2.40, w.y));
  float shelf = floor((w.y - 0.45) * 7.0);
  float spine = floor((w.x - 0.66) * 26.0);
  float bookPick = skHash(vec2(spine + shelf * 37.0, shelf + 3.0));
  vec3 book = mix(uOilBookA, uOilBookB, smoothstep(0.20, 0.55, bookPick));
  book = mix(book, uOilBookC, smoothstep(0.58, 0.88, skHash(vec2(spine * 3.0 + shelf, 7.0))));
  float innerCase = smoothstep(0.72, 0.80, w.x) * (1.0 - smoothstep(2.00, 2.08, w.x));
  float isBook = inCase * innerCase * smoothstep(0.48, 0.60, abs(n.z)) * smoothstep(0.58, 0.66, w.y) * (1.0 - smoothstep(2.08, 2.18, w.y)) * smoothstep(0.10, 0.35, skHash(vec2(spine, shelf)));
  pigment = mix(pigment, book, isBook);

  // Felt inset in the game table.
  float nearTable =
    smoothstep(0.12, 0.32, w.x) * (1.0 - smoothstep(1.12, 1.32, w.x)) *
    smoothstep(0.34, 0.54, w.z) * (1.0 - smoothstep(1.34, 1.54, w.z));
  float felt = nearTable * smoothstep(0.68, 0.72, w.y) * (1.0 - smoothstep(0.75, 0.79, w.y));
  pigment = mix(pigment, uOilRug, felt * 0.82);

  // A little steel for the monitor stand, chair frames and lamp stems.
  float steel = smoothstep(0.78, 0.92, nY) * smoothstep(0.35, 0.52, w.y);
  pigment = mix(pigment, uOilSteel, steel * 0.20);

  vec3 floorCol = mix(uOilFloor, uOilRug, floorM * (1.0 - smoothstep(0.58, 0.95, length(vec2(w.x - 0.55, w.z - 0.85)))));

  // Walls and floor win over the furniture fallback; they are the largest
  // colour areas and give the room its warm/cool light.
  pigment = mix(pigment, walls, max(wallL, wallR));
  pigment = mix(pigment, floorCol, floorM);

  // Keep the screen portrait, the game cover and the two logo plates in their
  // real colours; everything else is painted by the brush.
  float mx = max(base.r, max(base.g, base.b));
  float mn = min(base.r, min(base.g, base.b));
  float chroma = mx - mn;
  pigment = mix(pigment, base, smoothstep(0.32, 0.55, chroma));

  // The drawing's hatch and shadow stay legible through the paint, as if the
  // colour were glazed over the pen work.
  float lum = dot(base, vec3(0.2126, 0.7152, 0.0722));
  pigment *= 0.84 + 0.30 * clamp(lum, 0.0, 1.0);

  // Oil texture: broad dragged strokes and a finer weave, fixed in world space.
  float paint = skFbm(vec2(w.x * 10.0 + w.z * 5.0, w.y * 16.0));
  float streak = skFbm(vec2(w.x * 40.0 - w.y * 9.0, w.z * 33.0));
  pigment *= 0.86 + 0.26 * paint;
  pigment = mix(pigment, pigment * vec3(1.10, 0.94, 0.84), smoothstep(0.55, 0.90, paint) * 0.38);
  pigment += smoothstep(0.64, 0.88, streak) * 0.022;

  // Broad screen-space drag marks on top of the world-locked colour: oil is
  // moved around by the brush, not 3D-printed onto the wall.
  vec2 q = uv * resolution;
  float drag = skFbm(vec2(q.x * 0.012, q.y * 0.10) + 5.0);
  pigment *= 0.86 + 0.28 * drag;
  pigment = mix(pigment, pigment * vec3(1.10, 0.92, 0.82), smoothstep(0.50, 0.80, drag) * 0.34);
  pigment += smoothstep(0.66, 0.88, drag) * 0.018;

  return clamp(pigment, 0.0, 1.0);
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

  // The painter's brush. A faintly lagging capsule turns the pointer's path
  // into a single dragged mark; the ragged, dry edge makes it oil rather than
  // an airbrushed spotlight.
  if (uPointerAmount > 0.001) {
    float aspect = resolution.x / resolution.y;
    vec2 asp = vec2(aspect, 1.0);
    vec2 a = uPointerPrev * asp;
    vec2 b = uPointer * asp;
    float dist = skSegment(uv * asp, a, b);
    // Skip the expensive brush texture work outside the brush footprint.
    if (dist < uPointerRadius * 1.5) {
    float brushNoise = skFbm(uv * resolution / 46.0 + 9.0);
    float radius = uPointerRadius * (0.86 + 0.26 * brushNoise);
    float edge = dist / max(radius, 0.001);
    float mask = 1.0 - smoothstep(0.82, 1.06, edge);

    // Ragged, dry-brush fringe, but at a painterly scale rather than a spray of
    // single-pixel pores.
    float ragged = skFbm(uv * resolution / 30.0 + 12.0);
    mask *= smoothstep(0.06, 0.34, mask * 0.76 + ragged * 0.48);
    float dry = skFbm(uv * resolution / 7.0 + 4.0);
    mask *= mix(1.0, 0.60 + 0.40 * dry, smoothstep(0.60, 1.0, edge));
    mask *= 0.94 + 0.06 * skNoise(uv * resolution / 1.4);
    mask *= uPointerAmount;

    if (mask > 0.002) {
      float depth = skDepth(uv);
      if (depth < 0.999) {
        vec3 w = skWorld(uv, depth);
        vec3 n = skNormal(uv);
        vec3 oil = skOilPaint(w, n, base, uv);

        // Bristle marks along the stroke direction. The paint is dragged by
        // the brush, so the streaks run with the pointer path rather than
        // sitting in a fixed screen pattern.
        vec2 brushDir = normalize(b - a + vec2(0.00001));
        vec2 brushPerp = vec2(-brushDir.y, brushDir.x);
        vec2 rel = uv * asp - a;
        float along = dot(rel, brushDir);
        float across = dot(rel, brushPerp);
        float bristle = skNoise(vec2(across * 260.0, along * 2.2) + 3.0);
        float bristle2 = skNoise(vec2(across * 120.0, along * 1.2) + 11.0);
        oil *= 0.80 + 0.26 * bristle + 0.10 * bristle2;
        oil = mix(oil, oil * vec3(1.12, 0.94, 0.82), smoothstep(0.42, 0.80, bristle) * 0.35);

        float bristleEdge = skNoise(vec2(across * 300.0, along * 1.0) + 5.0);
        mask *= mix(1.0, smoothstep(0.20, 0.80, bristleEdge), smoothstep(0.62, 1.0, edge) * 0.55);

        base = mix(base, oil, clamp(mask * 0.98, 0.0, 1.0));

        // a thin, darker paint ridge just inside the brush edge
        float ridge = smoothstep(0.72, 0.96, edge) * (1.0 - smoothstep(0.98, 1.10, edge));
        base = mix(base, base * 0.82, ridge * mask * 0.18);
      }
    }
    }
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
        ['uInvProjection', new Uniform(new Matrix4())],
        ['uCameraWorld', new Uniform(new Matrix4())],
        ['uPointer', new Uniform(new Vector2(0.5, 0.5))],
        ['uPointerPrev', new Uniform(new Vector2(0.5, 0.5))],
        ['uPointerAmount', new Uniform(0.0)],
        ['uPointerRadius', new Uniform(0.185)],
        ['uOilWallWarm', new Uniform(OIL.wallWarm.clone())],
        ['uOilWallCool', new Uniform(OIL.wallCool.clone())],
        ['uOilFloor', new Uniform(OIL.floor.clone())],
        ['uOilWood', new Uniform(OIL.wood.clone())],
        ['uOilRug', new Uniform(OIL.rug.clone())],
        ['uOilSteel', new Uniform(OIL.steel.clone())],
        ['uOilBookA', new Uniform(OIL.bookA.clone())],
        ['uOilBookB', new Uniform(OIL.bookB.clone())],
        ['uOilBookC', new Uniform(OIL.bookC.clone())],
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

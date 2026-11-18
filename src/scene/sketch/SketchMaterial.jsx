import { forwardRef, useCallback } from 'react'
import * as THREE from 'three'
import { Uniform } from 'three'
import { sketchShared } from './shared'

const toneOf = (color) => {
  const c = new THREE.Color(color || '#f3efe6')
  // THREE.Color is already in linear working space here.
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  return THREE.MathUtils.clamp((lum - 0.01) / 0.99, 0, 1)
}

const HEADER = /* glsl */ `
varying vec3 vSkWorld;
varying vec3 vSkNormal;
varying vec2 vSketchUv;
uniform sampler2D uSketchMap;
uniform float uTone;
uniform float uSketchZoom;
uniform float uHatchPx;
uniform float uHatchWidthPx;
uniform vec3 uKeyDir;
uniform vec3 uPaper;
uniform vec3 uInk;

float skHatch2(vec2 p, float angle, float spacing) {
  vec2 axis = vec2(-sin(angle), cos(angle));
  float d = dot(p, axis);
  float f = abs(fract(d / spacing + 0.5) - 0.5) * spacing;
  float aa = fwidth(d) * clamp(uHatchWidthPx * 0.8, 0.8, 1.8) + 0.00001;
  return 1.0 - smoothstep(aa * 0.38, aa * 1.25, f);
}

float skHatch(vec3 p, vec3 n, float spacing, float angle) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= max(w.x + w.y + w.z, 0.0001);
  return
    w.x * skHatch2(p.yz, angle, spacing) +
    w.y * skHatch2(p.xz, angle, spacing) +
    w.z * skHatch2(p.xy, angle, spacing);
}
`

const SHADE = /* glsl */ `
vec3 skShade() {
  vec3 n = normalize(vSkNormal);
  if (!gl_FrontFacing) n = -n;

  float light = clamp(dot(n, uKeyDir) * 0.5 + 0.5 + 0.18, 0.0, 1.0);
  float shadow = 1.0;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    DirectionalLightShadow skShadow = directionalLightShadows[0];
    shadow = getShadow(
      directionalShadowMap[0],
      skShadow.shadowMapSize,
      skShadow.shadowIntensity,
      skShadow.shadowBias,
      skShadow.shadowRadius,
      vDirectionalShadowCoord[0]
    );
    shadow = receiveShadow ? shadow : 1.0;
  #endif

  float tone = clamp(uTone, 0.0, 1.0);
  float shade = 1.0 - light * mix(0.62, 1.0, tone);
  shade = max(shade, (1.0 - shadow) * 0.70);
  shade = max(shade, (1.0 - tone) * 0.40);

  float spacing = max(uHatchPx / max(uSketchZoom, 1.0), 0.0001);
  float w1 = smoothstep(0.24, 0.38, shade);
  float w2 = smoothstep(0.46, 0.62, shade);
  float w3 = smoothstep(0.68, 0.85, shade);

  float h1 = skHatch(vSkWorld, n, spacing, 0.63);
  float h2 = skHatch(vSkWorld, n, spacing, -0.63);
  float hd1 = skHatch(vSkWorld, n, spacing * 0.56, 0.63);
  float hd2 = skHatch(vSkWorld, n, spacing * 0.56, -0.63);
  float hatch = max(w1 * h1, max(w2 * max(h1, h2), w3 * max(hd1, hd2)));

  #ifdef SKETCH_MAP
    vec4 sketchMap = texture2D(uSketchMap, vSketchUv);
    float mapLum = dot(sketchMap.rgb, vec3(0.2126, 0.7152, 0.0722));
    float mapInk = 1.0 - smoothstep(0.16, 0.58, mapLum);
  #else
    float mapInk = 0.0;
  #endif

  #ifdef SKETCH_FLAT
    return mix(uPaper, uInk, clamp(mapInk, 0.0, 1.0));
  #else
    hatch = max(hatch, mapInk);
    return mix(uPaper, uInk, clamp(hatch * 0.94, 0.0, 1.0));
  #endif
}
`

// World-space triplanar hatching on the standard material's shader. The paper
// and ink colors are written straight into the beauty pass; the post effect
// then adds paper grain and the contour line on top.
const SketchMaterial = forwardRef(function SketchMaterial(
  { color = '#f3efe6', tone, map, flat = false, interactiveId, ...rest },
  ref,
) {
  const resolvedTone = tone ?? toneOf(color)

  const onBeforeCompile = useCallback(
    (shader) => {
      shader.defines = shader.defines || {}
      if (flat) shader.defines.SKETCH_FLAT = 1
      if (map) shader.defines.SKETCH_MAP = 1

      shader.uniforms.uTone = new Uniform(resolvedTone)
      shader.uniforms.uSketchZoom = sketchShared.uCameraZoom
      shader.uniforms.uHatchPx = sketchShared.uHatchPx
      shader.uniforms.uHatchWidthPx = sketchShared.uHatchWidthPx
      shader.uniforms.uKeyDir = sketchShared.uKeyDir
      shader.uniforms.uPaper = sketchShared.uPaper
      shader.uniforms.uInk = sketchShared.uInk
      shader.uniforms.uSketchMap = new Uniform(map || null)

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
varying vec3 vSkWorld;
varying vec3 vSkNormal;
varying vec2 vSketchUv;`,
        )
        .replace(
          '#include <uv_vertex>',
          /* glsl */ `#include <uv_vertex>
#ifdef SKETCH_MAP
vSketchUv = uv;
#endif`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          /* glsl */ `#include <beginnormal_vertex>
vSkNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        )
        .replace(
          '#include <project_vertex>',
          /* glsl */ `#include <project_vertex>
vSkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        )

      // Uniforms and small helpers first. The shading function itself has to
      // come after <shadowmap_pars_fragment>, because it refers to the light
      // shadow structs declared there.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${HEADER}`)
        .replace(
          '#include <shadowmap_pars_fragment>',
          `#include <shadowmap_pars_fragment>\n${SHADE}`,
        )
        .replace(
          '#include <opaque_fragment>',
          /* glsl */ `gl_FragColor = vec4(skShade(), diffuseColor.a);`,
        )
    },
    [flat, map, resolvedTone],
  )

  return (
    <meshStandardMaterial
      ref={ref}
      color={color}
      map={map}
      onBeforeCompile={onBeforeCompile}
      customProgramCacheKey={() => `sketch-${map ? 'map' : 'plain'}${flat ? '-flat' : ''}`}
      {...rest}
    />
  )
})

export default SketchMaterial

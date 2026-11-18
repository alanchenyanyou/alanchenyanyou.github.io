import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NormalPass } from 'postprocessing'
import { SketchEffect } from './SketchEffect'
import { sketchShared } from './shared'
import { COLOR } from './palette'
import { BOOKCASE, DESK, H, PAPERS, TABLE } from '../layout'
import { useStore } from '../../store'

// Normal + depth are captured by one extra scene render. Those two buffers are
// all the ink effect needs; the beauty pass is the only other scene render.
export default function SketchPipeline() {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const wash = useRef({
    amount: 0,
    center: new THREE.Vector2(0.5, 0.5),
    radius: 0.12,
    color: new THREE.Color(COLOR.ochre),
  })
  const work = useRef({
    p: new THREE.Vector3(),
    targetColor: new THREE.Color(),
  })

  const { normalPass, effect, target } = useMemo(() => {
    const renderTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    })
    renderTarget.texture.name = 'SketchNormalTarget'

    const depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    depthTexture.format = THREE.DepthFormat
    depthTexture.minFilter = THREE.NearestFilter
    depthTexture.magFilter = THREE.NearestFilter
    renderTarget.depthTexture = depthTexture

    const pass = new NormalPass(scene, camera, { renderTarget })

    // three no longer resizes an attached DepthTexture in RenderTarget.setSize,
    // so keep its image in step with the normal target.
    const resizeDepth = () => {
      depthTexture.image.width = renderTarget.width
      depthTexture.image.height = renderTarget.height
      depthTexture.needsUpdate = true
    }
    const setSize = pass.setSize.bind(pass)
    pass.setSize = (width, height) => {
      setSize(width, height)
      resizeDepth()
    }

    // Invisible interaction planes and the soft shadow quad behind the CV
    // papers would become opaque under the normal override material and hide
    // the objects behind them (books, papers). They must not cast ink edges.
    const render = pass.render.bind(pass)
    pass.render = (...args) => {
      const hidden = []
      scene.traverse((object) => {
        const material = object.material
        if (
          object.isMesh &&
          object.visible &&
          material &&
          material.transparent &&
          material.depthWrite === false
        ) {
          object.visible = false
          hidden.push(object)
        }
      })
      try {
        render(...args)
      } finally {
        for (const object of hidden) object.visible = true
      }
    }

    return { normalPass: pass, effect: new SketchEffect({ normalPass: pass }), target: renderTarget }
  }, [scene, camera])

  useFrame(({ camera }, dt) => {
    sketchShared.uCameraZoom.value = camera.zoom

    const store = useStore.getState()
    const hovered = store.focus || store.reading ? null : store.hovered
    let target = null
    let worldRadius = 0.12
    let color = COLOR.ochre

    if (hovered === 'cv') {
      target = [PAPERS.cx, PAPERS.y, -H + 0.02]
      worldRadius = 0.55
      color = COLOR.indigo
    } else if (hovered === 'writing') {
      const shelfY = { samples: 0.74, 'op-eds': 1.15, journal: 1.56 }
      target = [(BOOKCASE.x0 + BOOKCASE.x1) / 2, shelfY[store.hoveredShelf] ?? 1.15, -H + 0.18]
      worldRadius = 0.46
      color = COLOR.ochre
    } else if (hovered === 'about') {
      target = [-H + 0.19, DESK.top + 0.35, DESK.z]
      worldRadius = 0.42
      color = COLOR.ochre
    } else if (hovered === 'games') {
      target = [TABLE.x, TABLE.top + 0.05, TABLE.z]
      worldRadius = 0.6
      color = COLOR.indigo
    }

    const step = Math.min(dt, 0.064)
    if (target) {
      const p = work.current.p.set(target[0], target[1], target[2]).project(camera)
      const cx = (p.x + 1) / 2
      const cy = (p.y + 1) / 2
      const rUv = Math.max((worldRadius * camera.zoom) / Math.max(size.height, 1), 0.035)
      wash.current.center.x = THREE.MathUtils.damp(wash.current.center.x, cx, 14, step)
      wash.current.center.y = THREE.MathUtils.damp(wash.current.center.y, cy, 14, step)
      wash.current.radius = THREE.MathUtils.damp(wash.current.radius, rUv, 9, step)
      work.current.targetColor.copy(color)
      wash.current.color.lerp(work.current.targetColor, 1 - Math.exp(-12 * step))
      wash.current.amount = THREE.MathUtils.damp(wash.current.amount, 1, 7, step)
    } else {
      wash.current.amount = THREE.MathUtils.damp(wash.current.amount, 0, 9, step)
    }

    const uniforms = effect.uniforms
    uniforms.get('uWashAmount').value = wash.current.amount
    uniforms.get('uWashCenter').value.copy(wash.current.center)
    uniforms.get('uWashRadius').value = wash.current.radius
    uniforms.get('uWashColor').value.copy(wash.current.color)
  })

  useEffect(
    () => () => {
      normalPass.dispose()
      target.dispose()
      effect.dispose()
    },
    [normalPass, target, effect],
  )

  return (
    <>
      <primitive object={normalPass} />
      <primitive object={effect} />
    </>
  )
}

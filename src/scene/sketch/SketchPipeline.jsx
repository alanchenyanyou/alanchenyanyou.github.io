import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { NormalPass } from 'postprocessing'
import { SketchEffect } from './SketchEffect'
import { sketchShared } from './shared'

// Normal + depth are captured by one extra scene render. Those two buffers are
// all the ink effect needs; the beauty pass is the only other scene render.
export default function SketchPipeline() {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)

  // The pointer lives in normalised canvas coordinates. The smoothed point is
  // the brush centre; the lagging trail turns motion into a short painted mark.
  const pointer = useRef({
    target: new THREE.Vector2(0.5, 0.5),
    smooth: new THREE.Vector2(0.5, 0.5),
    trail: new THREE.Vector2(0.5, 0.5),
    amount: 0,
    active: false,
    used: false,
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

  // Track only the canvas itself: when the pointer is over a panel or the
  // masthead, the room underneath stays black and white.
  useEffect(() => {
    const el = gl.domElement

    const onMove = (event) => {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const x = (event.clientX - rect.left) / rect.width
      const y = 1 - (event.clientY - rect.top) / rect.height
      const state = pointer.current
      if (!state.used) {
        state.smooth.set(x, y)
        state.trail.set(x, y)
        state.used = true
      }
      state.target.set(x, y)
      state.active = true
    }

    const onEnter = () => {
      pointer.current.active = true
    }
    const onLeave = () => {
      pointer.current.active = false
    }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [gl])

  useFrame(({ camera }, dt) => {
    sketchShared.uCameraZoom.value = camera.zoom

    const state = pointer.current
    const step = Math.min(dt, 0.064)

    state.smooth.x = THREE.MathUtils.damp(state.smooth.x, state.target.x, 22, step)
    state.smooth.y = THREE.MathUtils.damp(state.smooth.y, state.target.y, 22, step)
    state.trail.x = THREE.MathUtils.damp(state.trail.x, state.smooth.x, 5, step)
    state.trail.y = THREE.MathUtils.damp(state.trail.y, state.smooth.y, 5, step)
    state.amount = THREE.MathUtils.damp(state.amount, state.active ? 1 : 0, 9, step)

    const uniforms = effect.uniforms
    uniforms.get('uPointer').value.copy(state.smooth)
    uniforms.get('uPointerPrev').value.copy(state.trail)
    uniforms.get('uPointerAmount').value = state.amount
    uniforms.get('uInvProjection').value.copy(camera.projectionMatrixInverse)
    uniforms.get('uCameraWorld').value.copy(camera.matrixWorld)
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

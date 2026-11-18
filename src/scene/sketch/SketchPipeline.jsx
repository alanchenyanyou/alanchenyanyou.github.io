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

  // Pointer positions are normalised canvas coordinates. The smoothed point is
  // the brush tip; the previous frame's point gives the trail buffer a segment
  // to draw instead of a dotted line.
  const pointer = useRef({
    target: new THREE.Vector2(0.5, 0.5),
    smooth: new THREE.Vector2(0.5, 0.5),
    previous: new THREE.Vector2(0.5, 0.5),
    over: false,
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

    const readEvent = (event) => {
      const rect = el.getBoundingClientRect()
      if (!rect.width || !rect.height) return null
      return {
        x: (event.clientX - rect.left) / rect.width,
        y: 1 - (event.clientY - rect.top) / rect.height,
      }
    }

    const onMove = (event) => {
      const p = readEvent(event)
      if (!p) return
      const state = pointer.current
      if (!state.used) {
        state.smooth.set(p.x, p.y)
        state.previous.set(p.x, p.y)
        state.used = true
      }
      state.target.set(p.x, p.y)
      state.over = true
    }

    const onEnter = (event) => {
      const p = readEvent(event)
      if (!p) return
      const state = pointer.current
      // Entering the canvas should not draw a line from wherever the pointer
      // left it last time.
      state.smooth.set(p.x, p.y)
      state.previous.set(p.x, p.y)
      state.target.set(p.x, p.y)
      state.used = true
      state.over = true
    }
    const onLeave = () => {
      pointer.current.over = false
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

    state.previous.copy(state.smooth)
    let moving = false
    if (state.over && state.used) {
      const dx = state.target.x - state.smooth.x
      const dy = state.target.y - state.smooth.y
      moving = dx * dx + dy * dy > 1e-7
      state.smooth.x = THREE.MathUtils.damp(state.smooth.x, state.target.x, 24, step)
      state.smooth.y = THREE.MathUtils.damp(state.smooth.y, state.target.y, 24, step)
    }

    const uniforms = effect.uniforms
    uniforms.get('uPointer').value.copy(state.smooth)
    uniforms.get('uPointerPrev').value.copy(state.previous)
    uniforms.get('uPointerActive').value = moving ? 1 : 0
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

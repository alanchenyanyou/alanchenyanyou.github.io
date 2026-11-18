import { useEffect, useMemo } from 'react'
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

  useFrame(({ camera }) => {
    sketchShared.uCameraZoom.value = camera.zoom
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

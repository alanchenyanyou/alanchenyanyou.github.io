import {
  Color,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector2,
  WebGLRenderTarget,
} from 'three'
import {
  makeColorCoverTexture,
  makeColorRugTexture,
  makeColorWoodTexture,
} from './colorTextures'

// A parallel, fully coloured copy of the room. It is rendered only while the
// pointer is over the sheet and sampled under the cursor by the sketch effect,
// so the drawing stays black and white everywhere except the small colour lens.
export default class ColorReveal {
  constructor() {
    this.scene = new Scene()
    this.scene.background = new Color('#f3efe6')
    this.ready = false
    this.size = new Vector2()
    this.texture = null
    this.materials = []
    this.textures = []

    this.target = new WebGLRenderTarget(2, 2, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      format: RGBAFormat,
      type: UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    })
    this.target.texture.generateMipmaps = false
  }

  build(sourceScene) {
    if (this.ready) return
    sourceScene.updateMatrixWorld(true)

    this.wood = makeColorWoodTexture()
    this.rug = makeColorRugTexture()
    this.textures.push(this.wood, this.rug)
    this.covers = new Map()

    sourceScene.traverse((object) => {
      if (!object.isMesh || !object.visible) return
      const first = Array.isArray(object.material) ? object.material[0] : object.material
      if (!first) return
      // Invisible interaction planes and the soft CV shadow are not part of the
      // room; neither is the shader-driven steam.
      if (first.transparent && first.depthWrite === false) return
      if (first.isShaderMaterial) return

      const material = this.materialFor(object)
      if (!material) return
      const mesh = new Mesh(object.geometry, material)
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(object.matrixWorld)
      mesh.matrixWorld.copy(object.matrixWorld)
      mesh.frustumCulled = false
      this.scene.add(mesh)
    })

    this.ready = true
  }

  materialFor(object) {
    const source = object.material
    if (Array.isArray(source)) return source.map((material, index) => this.oneMaterial(object, material, index))
    return this.oneMaterial(object, source, 0)
  }

  oneMaterial(object, source, index) {
    if (!source) return null

    if (object.name === 'floor') {
      const material = new MeshBasicMaterial({ map: this.wood, toneMapped: false })
      this.materials.push(material)
      return material
    }
    if (object.name === 'rug') {
      const material = new MeshBasicMaterial({ map: this.rug, toneMapped: false })
      this.materials.push(material)
      return material
    }
    if (object.name === 'faceout' && index === 4 && object.userData.coverItem) {
      const item = object.userData.coverItem
      const kind = object.userData.coverKind
      const key = `${item.id}:${kind}`
      let cover = this.covers.get(key)
      if (!cover) {
        cover = makeColorCoverTexture(item, kind)
        this.covers.set(key, cover)
        this.textures.push(cover)
      }
      const material = new MeshBasicMaterial({ map: cover, toneMapped: false })
      this.materials.push(material)
      return material
    }

    if (source.isMeshBasicMaterial) {
      const material = new MeshBasicMaterial({
        color: source.color ? source.color.clone() : 0xffffff,
        map: source.map || null,
        transparent: source.transparent,
        opacity: source.opacity,
        alphaTest: source.alphaTest,
        side: source.side,
        depthWrite: source.depthWrite,
        toneMapped: false,
      })
      this.materials.push(material)
      return material
    }

    // Every hand-built prop passed its original pigment into SketchMaterial,
    // so the colour copy can simply use that pigment without the ink shader.
    const material = new MeshBasicMaterial({
      color: source.color ? source.color.clone() : 0xffffff,
      side: source.side,
      toneMapped: false,
    })
    this.materials.push(material)
    return material
  }

  update(renderer, camera, amount) {
    if (!this.ready || !camera || amount <= 0.001) return null

    renderer.getSize(this.size)
    const w = Math.max(2, Math.floor(this.size.x / 2))
    const h = Math.max(2, Math.floor(this.size.y / 2))
    const sizeChanged = this.target.width !== w || this.target.height !== h
    if (sizeChanged) this.target.setSize(w, h)

    // The colour room is static and the lens itself can slide over a cached
    // full-screen colour image. Re-render only when the reveal starts, the
    // camera zooms, the canvas resizes, or a slow refresh catches animations.
    const now = performance.now()
    const zoom = camera.zoom
    const stale =
      !this.texture ||
      this.lastAmount <= 0.001 ||
      sizeChanged ||
      Math.abs(zoom - (this.lastZoom ?? zoom)) > 0.001 ||
      now - (this.lastRender ?? 0) > 500

    this.lastAmount = amount
    if (!stale) return this.texture

    const previousTarget = renderer.getRenderTarget()
    const previousAutoClear = renderer.autoClear
    renderer.autoClear = true
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, camera)
    renderer.setRenderTarget(previousTarget)
    renderer.autoClear = previousAutoClear
    this.texture = this.target.texture
    this.lastZoom = zoom
    this.lastRender = now
    return this.texture
  }

  dispose() {
    this.target?.dispose()
    for (const material of this.materials) material.dispose()
    for (const texture of this.textures) texture.dispose()
    this.scene?.clear()
    this.materials = []
    this.textures = []
    this.ready = false
  }
}

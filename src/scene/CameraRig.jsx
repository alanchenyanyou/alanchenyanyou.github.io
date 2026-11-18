import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { useStore } from '../store'
import { FOCUS, H, WALL_H, WALL_T, SLAB } from './layout'

const AZ = Math.PI / 4
const EL = THREE.MathUtils.degToRad(31)
const DIST = 30

const dirFrom = (az, el, out = new THREE.Vector3()) =>
  out.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))

// Room bounding box corners, used to fit the room to the viewport.
const corners = []
for (const x of [-H - WALL_T, H]) for (const y of [-SLAB, WALL_H]) for (const z of [-H - WALL_T, H]) corners.push(new THREE.Vector3(x, y, z))

// Width of the side panel that covers part of the screen in each focus state.
export function panelLayout(width, height) {
  const mobile = width < 760
  if (mobile) return { mobile, panelW: width, sheetH: Math.round(height * 0.62) }
  return { mobile, panelW: Math.min(680, Math.round(width * 0.5)), sheetH: 0 }
}

export default function CameraRig() {
  const { camera, size } = useThree()
  const focus = useStore((s) => s.focus)
  const reading = useStore((s) => s.reading)
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 })
  const anim = useRef({ tx: 0, ty: 0, tz: 0, zoom: 1, px: 0, py: 0 }).current
  const intro = useRef({ k: 0.86 }).current

  // fit: base zoom + centre of the room on screen
  const fit = useMemo(() => {
    const dir = dirFrom(AZ, EL)
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize()
    const up = new THREE.Vector3().crossVectors(dir, right).normalize()
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const c of corners) {
      const px = c.dot(right)
      const py = c.dot(up)
      minX = Math.min(minX, px); maxX = Math.max(maxX, px)
      minY = Math.min(minY, py); maxY = Math.max(maxY, py)
    }
    const w = maxX - minX
    const h = maxY - minY
    const mobile = size.width < 760
    const padX = mobile ? 1.06 : 1.22
    const padY = mobile ? 1.5 : 1.14
    const zoom = Math.min(size.width / (w * padX), size.height / (h * padY))
    // world point at the visual centre of the room's silhouette (shifted a touch upward for the header)
    const centre = right.clone().multiplyScalar((minX + maxX) / 2).add(up.clone().multiplyScalar((minY + maxY) / 2 - h * 0.02))
    return { zoom, centre }
  }, [size.width, size.height])

  // pointer parallax
  useEffect(() => {
    const onMove = (e) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  // intro: settle in from slightly further away
  useEffect(() => {
    gsap.to(intro, { k: 1, duration: 2.4, ease: 'power3.out', delay: 0.2 })
  }, [intro])

  // move to the focused object
  useEffect(() => {
    const { mobile, panelW, sheetH } = panelLayout(size.width, size.height)
    let target = fit.centre
    let zoom = 1
    let px = 0
    let py = 0
    const f = focus && FOCUS[focus]
    if (f) {
      target = new THREE.Vector3(...f.target)
      zoom = f.zoom * (mobile ? 0.9 : 1)
      if (focus !== 'cv') {
        if (mobile) py = sheetH / 2
        else px = panelW / 2
      }
      if (reading) zoom *= 1.08
    }
    gsap.to(anim, {
      tx: target.x,
      ty: target.y,
      tz: target.z,
      zoom,
      px,
      py,
      duration: f ? 1.35 : 1.15,
      ease: 'power3.inOut',
      overwrite: true,
    })
  }, [focus, reading, fit, size.width, size.height, anim])

  // initialise to the room centre
  useEffect(() => {
    anim.tx = fit.centre.x
    anim.ty = fit.centre.y
    anim.tz = fit.centre.z
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tmp = useMemo(
    () => ({ dir: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), target: new THREE.Vector3() }),
    []
  )

  useFrame((state, dt) => {
    const p = pointer.current
    const calm = useStore.getState().focus ? 0.35 : 1
    p.sx = THREE.MathUtils.damp(p.sx, p.x * calm, 2.2, dt)
    p.sy = THREE.MathUtils.damp(p.sy, p.y * calm, 2.2, dt)
    const t = state.clock.elapsedTime
    const breathe = Math.sin(t * 0.25) * 0.004
    const az = AZ + p.sx * 0.045 + breathe
    const el = EL - p.sy * 0.025 + Math.cos(t * 0.2) * 0.002

    dirFrom(az, el, tmp.dir)
    tmp.right.crossVectors(THREE.Object3D.DEFAULT_UP, tmp.dir).normalize()
    tmp.up.crossVectors(tmp.dir, tmp.right).normalize()

    const z = fit.zoom * anim.zoom * intro.k
    // shift the view so the object sits beside the panel rather than under it
    tmp.target.set(anim.tx, anim.ty, anim.tz)
    tmp.target.addScaledVector(tmp.right, anim.px / z)
    tmp.target.addScaledVector(tmp.up, -anim.py / z)

    camera.position.copy(tmp.target).addScaledVector(tmp.dir, DIST)
    camera.lookAt(tmp.target)
    if (Math.abs(camera.zoom - z) > 1e-4) {
      camera.zoom = z
      camera.updateProjectionMatrix()
    }
  })

  return null
}

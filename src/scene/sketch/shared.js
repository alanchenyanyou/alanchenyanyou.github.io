import { Uniform, Vector3 } from 'three'
import { COLOR } from './palette'

// Shared by every SketchMaterial. One manager updates the camera zoom each
// frame so the hatch spacing stays at the same number of CSS pixels on screen.
export const sketchShared = {
  uCameraZoom: new Uniform(100),
  uHatchPx: new Uniform(6.2),
  uHatchWidthPx: new Uniform(1.35),
  uKeyDir: new Uniform(new Vector3(2.6, 7.4, 5.4).normalize()),
  uPaper: new Uniform(COLOR.paper.clone()),
  uInk: new Uniform(COLOR.ink.clone()),
}

import * as THREE from 'three'

// The whole page is one sheet of warm paper with dark ink on it.
// These colors are converted to the renderer's linear working space by THREE.Color.
export const PALETTE = {
  paper: '#f3efe6',
  ink: '#1c1b19',
  ochre: '#c9874a',
  indigo: '#3c5a7a',
}

export const COLOR = {
  paper: new THREE.Color(PALETTE.paper),
  ink: new THREE.Color(PALETTE.ink),
  ochre: new THREE.Color(PALETTE.ochre),
  indigo: new THREE.Color(PALETTE.indigo),
}

// The colour that lives under the cursor. These are deliberately a small,
// warm/cool oil palette rather than the original material colours: the sketch
// is a drawing of the room, and the brush is the painter colouring it in.
export const OIL = {
  wallWarm: new THREE.Color('#d8a052'),
  wallCool: new THREE.Color('#6f9bb4'),
  floor: new THREE.Color('#c47a45'),
  wood: new THREE.Color('#7a4a2d'),
  rug: new THREE.Color('#7e8a4d'),
  steel: new THREE.Color('#41545e'),
  bookA: new THREE.Color('#c44f30'),
  bookB: new THREE.Color('#2f6f96'),
  bookC: new THREE.Color('#b39a3b'),
}

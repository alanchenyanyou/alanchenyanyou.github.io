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

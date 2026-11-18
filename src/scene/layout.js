// Room in metres. Floor top at y = 0.
// Left wall is the plane x = -H (faces +x); right wall is the plane z = -H (faces +z).
export const H = 2.2
export const WALL_H = 3.0
export const WALL_T = 0.12
export const SLAB = 0.16

export const COLORS = {
  background: '#e6d8cb',
  wall: '#ece6de',
  wallEdge: '#f6f2ec',
  slab: '#efe9e1',
  skirting: '#f3efe9',
  deskTop: '#efebe5',
  steel: '#2b2926',
  walnut: '#5e412d',
  walnutDark: '#4a3323',
  felt: '#2f463a',
  shelf: '#6a4a33',
  shelfInner: '#553a28',
  brass: '#b8955a',
}

// Points the camera moves to when an object is opened.
export const FOCUS = {
  cv: { target: [-0.85, 1.6, -H], zoom: 1.75 },
  writing: { target: [1.4, 1.3, -H + 0.2], zoom: 1.7 },
  about: { target: [-1.95, 1.0, -0.4], zoom: 2.3 },
  games: { target: [0.55, 0.75, 0.85], zoom: 2.0 },
}

export const DESK = { x: -H + 0.36, z: -0.4, top: 0.74, len: 1.5, depth: 0.68 }
export const BOOKCASE = { x0: 0.66, x1: 2.1, depth: 0.34, height: 2.4 }
export const TABLE = { x: 0.55, z: 0.85, size: 0.92, top: 0.72 }
export const PAPERS = { y: 1.66, w: 0.5, gap: 0.08, cx: -0.85 }

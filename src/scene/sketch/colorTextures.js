// The colour version of the room, used only under the pointer. These are the
// original wood, rug and book-cover textures from before the sketch pass; the
// rest of the colour scene is built from each mesh's own material colour.
import * as THREE from 'three'

// Small seeded RNG so the room looks the same on every visit.
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function finish(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = aniso
  t.needsUpdate = true
  return t
}

const hex = (h) => {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const shade = (h, f) => {
  const [r, g, b] = hex(h)
  const k = (v) => Math.max(0, Math.min(255, Math.round(v * f)))
  return `rgb(${k(r)},${k(g)},${k(b)})`
}

export function makeColorWoodTexture() {
  const S = 2048
  const [c, g] = canvas(S, S)
  const r = rng(11)
  const rows = 16
  const rowH = S / rows
  const base = '#b58a5f'
  g.fillStyle = base
  g.fillRect(0, 0, S, S)
  for (let i = 0; i < rows; i++) {
    let x = -r() * S * 0.6
    const y = i * rowH
    while (x < S) {
      const len = S * (0.45 + r() * 0.4)
      const tone = 0.9 + r() * 0.16
      const grd = g.createLinearGradient(0, y, 0, y + rowH)
      grd.addColorStop(0, shade(base, tone * 1.02))
      grd.addColorStop(1, shade(base, tone * 0.97))
      g.fillStyle = grd
      const draw = (ox) => g.fillRect(x + ox, y, len, rowH)
      draw(0)
      if (x + len > S) draw(-S)
      // grain
      g.save()
      g.beginPath()
      g.rect(x, y, len, rowH)
      if (x + len > S) g.rect(x - S, y, len, rowH)
      g.clip()
      for (let k = 0; k < 18; k++) {
        const gy = y + r() * rowH
        const amp = 1 + r() * 3
        const freq = 0.002 + r() * 0.006
        const ph = r() * 10
        g.strokeStyle = `rgba(${r() > 0.5 ? '70,42,20' : '235,205,165'},${0.05 + r() * 0.08})`
        g.lineWidth = 0.6 + r() * 1.6
        g.beginPath()
        for (let gx = x - 4; gx <= x + len + 4; gx += 12) {
          const yy = gy + Math.sin(gx * freq + ph) * amp
          gx === x - 4 ? g.moveTo(gx, yy) : g.lineTo(gx, yy)
        }
        g.stroke()
        if (x + len > S) {
          g.save()
          g.translate(-S, 0)
          g.stroke()
          g.restore()
        }
      }
      // a knot now and then
      if (r() > 0.82) {
        const kx = x + r() * len
        const ky = y + rowH * (0.3 + r() * 0.4)
        const rad = g.createRadialGradient(kx, ky, 0, kx, ky, 10 + r() * 8)
        rad.addColorStop(0, 'rgba(80,48,22,0.35)')
        rad.addColorStop(1, 'rgba(80,48,22,0)')
        g.fillStyle = rad
        g.fillRect(kx - 30, ky - 30, 60, 60)
      }
      g.restore()
      // end joint
      g.fillStyle = 'rgba(60,36,18,0.55)'
      g.fillRect(((x + len) % S + S) % S, y, 2, rowH)
      x += len
    }
    // seam between rows
    g.fillStyle = 'rgba(55,32,15,0.55)'
    g.fillRect(0, y, S, 2)
    g.fillStyle = 'rgba(255,235,205,0.12)'
    g.fillRect(0, y + 2, S, 1)
  }
  const t = finish(c, { repeat: true, aniso: 16 })
  t.repeat.set(2, 2)
  return t
}

function wrap(g, text, maxW) {
  const words = text.split(' ')
  const lines = []
  let line = ''
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (g.measureText(test).width > maxW && line) {
      lines.push(line)
      line = w
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

// ---------- face-out covers for op-eds and writing samples
export function makeColorCoverTexture(item, kind) {
  const W = 768
  const H = 1024
  const [c, g] = canvas(W, H)
  const { paper = '#f1ede6', ink = '#1f1d1a', accent = '#7a3b2e' } = item.cover || {}
  g.fillStyle = paper
  g.fillRect(0, 0, W, H)
  const r = rng(item.id.length * 97)
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(90,75,60,${r() * 0.04})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }
  const pad = 70
  g.fillStyle = accent
  g.fillRect(pad, pad, W - pad * 2, 10)
  g.fillStyle = ink
  g.textAlign = 'left'
  g.textBaseline = 'top'
  g.font = '500 34px Inter, Helvetica, Arial, sans-serif'
  const eyebrow = (kind === 'sample' ? 'WRITING SAMPLE' : item.outlet.toUpperCase()).split('').join(' ')
  g.fillText(eyebrow, pad, pad + 40)
  g.font = '500 76px "Cormorant Garamond", Georgia, serif'
  const lines = wrap(g, item.title, W - pad * 2)
  let y = pad + 130
  for (const l of lines.slice(0, 6)) {
    g.fillText(l, pad, y)
    y += 82
  }
  g.fillStyle = accent
  g.fillRect(pad, H - pad - 70, 90, 4)
  g.fillStyle = ink
  g.font = 'italic 400 40px "Cormorant Garamond", Georgia, serif'
  g.fillText(kind === 'sample' ? 'Yanyou (Alan) Chen' : item.date, pad, H - pad - 50)
  return finish(c, { aniso: 16 })
}

// ---------- rug under the game table
export function makeColorRugTexture() {
  const W = 1024
  const H = 768
  const [c, g] = canvas(W, H)
  g.fillStyle = '#d9cdbb'
  g.fillRect(0, 0, W, H)
  const r = rng(3)
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,250,240,${r() * 0.12})` : `rgba(120,100,75,${r() * 0.1})`
    g.fillRect(r() * W, r() * H, 2, 2)
  }
  g.strokeStyle = 'rgba(126,104,78,0.55)'
  g.lineWidth = 10
  g.strokeRect(46, 46, W - 92, H - 92)
  g.strokeStyle = 'rgba(126,104,78,0.3)'
  g.lineWidth = 3
  g.strokeRect(70, 70, W - 140, H - 140)
  return finish(c, { aniso: 8 })
}


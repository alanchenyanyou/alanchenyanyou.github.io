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

// ---------- oak floor: planks run along x, 4.4 m covered by one 2.2 m tile repeated twice
export function makeWoodTexture() {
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

// ---------- tileable value noise (for the coffee steam)
export function makeNoiseTexture(size = 128) {
  const [c, g] = canvas(size, size)
  const img = g.createImageData(size, size)
  const r = rng(5)
  const octave = (period) => {
    const grid = Array.from({ length: period * period }, () => r())
    const at = (x, y) => grid[((y + period) % period) * period + ((x + period) % period)]
    return (x, y) => {
      const fx = (x / size) * period
      const fy = (y / size) * period
      const x0 = Math.floor(fx)
      const y0 = Math.floor(fy)
      const sx = fx - x0
      const sy = fy - y0
      const u = sx * sx * (3 - 2 * sx)
      const v = sy * sy * (3 - 2 * sy)
      const a = at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u
      const b = at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u
      return a * (1 - v) + b * v
    }
  }
  const o1 = octave(4)
  const o2 = octave(8)
  const o3 = octave(16)
  const vals = new Float32Array(size * size)
  let lo = Infinity
  let hi = -Infinity
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const n = o1(x, y) * 0.55 + o2(x, y) * 0.3 + o3(x, y) * 0.15
      vals[y * size + x] = n
      lo = Math.min(lo, n)
      hi = Math.max(hi, n)
    }
  // stretch to the full 0..1 range so the smoke threshold behaves
  for (let k = 0; k < vals.length; k++) {
    const v = Math.round(((vals[k] - lo) / (hi - lo)) * 255)
    img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = v
    img.data[k * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  const t = finish(c, { srgb: false, repeat: true, aniso: 1 })
  return t
}

// ---------- the two sheets on the wall: just a C and a V
export function makeLetterTexture(letter) {
  const W = 1024
  const H = Math.round(W * 1.4142)
  const [c, g] = canvas(W, H)
  g.fillStyle = '#fbfaf6'
  g.fillRect(0, 0, W, H)
  // faint paper fibre
  const r = rng(letter.charCodeAt(0))
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(120,105,85,${r() * 0.035})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }
  g.fillStyle = '#1c1a18'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = `400 ${Math.round(W * 0.74)}px "Bodoni Moda", "Didot", "Bodoni 72", Georgia, serif`
  const m = g.measureText(letter)
  const asc = m.actualBoundingBoxAscent || W * 0.5
  const desc = m.actualBoundingBoxDescent || 0
  g.fillText(letter, W / 2, H * 0.47 + (asc - desc) / 2)
  return finish(c, { aniso: 16 })
}

// soft rectangle used as a contact shadow behind a sheet of paper
export function makeSoftShadowTexture() {
  const S = 256
  const [c, g] = canvas(S, S)
  g.filter = 'blur(18px)'
  g.fillStyle = 'rgba(40,28,18,1)'
  g.fillRect(48, 48, S - 96, S - 96)
  g.filter = 'none'
  return finish(c, { srgb: false, aniso: 1 })
}

// ---------- brass label plates on the shelves
export function makeLabelTexture(numeral, text) {
  const W = 1024
  const H = 160
  const [c, g] = canvas(W, H)
  const grd = g.createLinearGradient(0, 0, 0, H)
  grd.addColorStop(0, '#d9bf8a')
  grd.addColorStop(0.45, '#b8955a')
  grd.addColorStop(1, '#8f6f3d')
  g.fillStyle = grd
  g.fillRect(0, 0, W, H)
  g.strokeStyle = 'rgba(60,40,15,0.45)'
  g.lineWidth = 4
  g.strokeRect(6, 6, W - 12, H - 12)
  g.fillStyle = '#3a2a14'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '500 64px "Cormorant Garamond", Georgia, serif'
  const label = `${numeral}  ·  ${text.toUpperCase()}`
  // letter-spaced by hand
  const spaced = label.split('').join(' ')
  g.fillText(spaced, W / 2, H / 2 + 4)
  return finish(c, { aniso: 16 })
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
export function makeCoverTexture(item, kind) {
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
export function makeRugTexture() {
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

// ---------- monitor wallpaper: the avatar photo, cropped to 16:9
export function makeScreenTexture(src) {
  const W = 1280
  const H = 720
  const [c, g] = canvas(W, H)
  const fallback = () => {
    const grd = g.createLinearGradient(0, 0, W, H)
    grd.addColorStop(0, '#d8c9b8')
    grd.addColorStop(1, '#9d8a78')
    g.fillStyle = grd
    g.fillRect(0, 0, W, H)
  }
  fallback()
  const tex = finish(c, { aniso: 8 })
  const img = new Image()
  img.onload = () => {
    const s = Math.max(W / img.width, H / img.height)
    const dw = img.width * s
    const dh = img.height * s
    // keep faces in frame: anchor the crop toward the upper third
    g.drawImage(img, (W - dw) / 2, (H - dh) * 0.3, dw, dh)
    const sheen = g.createLinearGradient(0, 0, W, H)
    sheen.addColorStop(0, 'rgba(255,255,255,0.10)')
    sheen.addColorStop(0.45, 'rgba(255,255,255,0)')
    g.fillStyle = sheen
    g.fillRect(0, 0, W, H)
    tex.needsUpdate = true
  }
  img.src = src
  return tex
}

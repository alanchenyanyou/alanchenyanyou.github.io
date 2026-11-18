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

// ---------- floor: ink plank seams + a few grain lines, no wood colour
export function makeWoodTexture() {
  const S = 2048
  const [c, g] = canvas(S, S)
  const r = rng(11)
  const rows = 16
  const rowH = S / rows
  g.fillStyle = '#f3efe6'
  g.fillRect(0, 0, S, S)

  const ink = (a) => `rgba(38,34,29,${a})`
  for (let i = 0; i < rows; i++) {
    let x = -r() * S * 0.6
    const y = i * rowH
    while (x < S) {
      const len = S * (0.45 + r() * 0.4)
      // a little warp in the plank grain, never a fill
      g.save()
      g.beginPath()
      g.rect(x, y, len, rowH)
      if (x + len > S) g.rect(x - S, y, len, rowH)
      g.clip()
      const grains = 3 + Math.floor(r() * 4)
      for (let k = 0; k < grains; k++) {
        const gy = y + rowH * (0.12 + r() * 0.76)
        const amp = 1 + r() * 3
        const freq = 0.002 + r() * 0.005
        const ph = r() * 10
        g.strokeStyle = ink(0.12 + r() * 0.18)
        g.lineWidth = 0.7 + r() * 0.8
        g.beginPath()
        for (let gx = x - 4; gx <= x + len + 4; gx += 14) {
          const yy = gy + Math.sin(gx * freq + ph) * amp
          gx === x - 4 ? g.moveTo(gx, yy) : g.lineTo(gx, yy)
        }
        g.stroke()
      }
      g.restore()
      // butt joint at the end of each board
      g.fillStyle = ink(0.6)
      g.fillRect(((x + len) % S + S) % S, y, 7, rowH)
      x += len
    }
    // seam between rows
    g.fillStyle = ink(0.68)
    g.fillRect(0, y, S, 8)
  }
  const t = finish(c, { repeat: true, aniso: 16 })
  t.repeat.set(1, 1)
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

// ---------- the two sheets on the wall: a big inked C / V with a drawn border
export function makeLetterTexture(letter) {
  const W = 1024
  const H = Math.round(W * 1.4142)
  const [c, g] = canvas(W, H)
  g.fillStyle = '#fbf8f0'
  g.fillRect(0, 0, W, H)
  const r = rng(letter.charCodeAt(0))
  for (let i = 0; i < 3200; i++) {
    g.fillStyle = `rgba(105,92,74,${r() * 0.045})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }

  // hand-drawn double border, deliberately a little off-square
  const border = (inset, alpha, width) => {
    g.save()
    g.strokeStyle = `rgba(28,27,25,${alpha})`
    g.lineWidth = width
    g.lineJoin = 'round'
    const j = () => (r() - 0.5) * 3
    g.beginPath()
    g.moveTo(inset + j(), inset + j())
    g.lineTo(W - inset + j(), inset + j())
    g.lineTo(W - inset + j(), H - inset + j())
    g.lineTo(inset + j(), H - inset + j())
    g.closePath()
    g.stroke()
    g.restore()
  }
  border(34, 0.52, 4)
  border(48, 0.22, 2)

  g.fillStyle = '#141312'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.font = `700 ${Math.round(W * 0.82)}px "Bodoni Moda", "Didot", "Bodoni 72", Georgia, serif`
  const m = g.measureText(letter)
  const asc = m.actualBoundingBoxAscent || W * 0.56
  const desc = m.actualBoundingBoxDescent || 0
  g.fillText(letter, W / 2, H * 0.46 + (asc - desc) / 2)

  // a small typeset caption makes the pair read as CURRICULUM VITAE at a glance
  g.strokeStyle = 'rgba(28,27,25,0.45)'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(W * 0.34, H * 0.84)
  g.lineTo(W * 0.66, H * 0.84)
  g.stroke()
  g.fillStyle = 'rgba(28,27,25,0.75)'
  g.font = '500 28px "Cormorant Garamond", Georgia, serif'
  g.letterSpacing = '9px'
  g.fillText('CURRICULUM VITAE', W / 2, H * 0.90)
  g.letterSpacing = '0px'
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

// ---------- paper gallery labels inside the three writing bays
export function makeLabelTexture(numeral, text) {
  const W = 1024
  const H = 170
  const [c, g] = canvas(W, H)
  g.fillStyle = '#f7f2e8'
  g.fillRect(0, 0, W, H)
  const r = rng(text.length * 31)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(80,65,48,${r() * 0.05})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }
  g.strokeStyle = 'rgba(28,27,25,0.7)'
  g.lineWidth = 4
  g.strokeRect(10, 10, W - 20, H - 20)
  g.strokeStyle = 'rgba(28,27,25,0.22)'
  g.lineWidth = 2
  g.strokeRect(18, 18, W - 36, H - 36)

  g.fillStyle = '#1c1b19'
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.font = '700 104px "Cormorant Garamond", Georgia, serif'
  g.fillText(numeral, 36, H / 2 + 4)
  g.strokeStyle = 'rgba(28,27,25,0.45)'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(132, 30)
  g.lineTo(132, H - 30)
  g.stroke()

  g.font = '700 108px "Cormorant Garamond", Georgia, serif'
  g.letterSpacing = '0px'
  g.fillText(text.toUpperCase(), 164, H / 2 + 2)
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

// ---------- face-out covers for op-eds and writing samples (ink on paper)
export function makeCoverTexture(item, kind) {
  const W = 768
  const H = 1024
  const [c, g] = canvas(W, H)
  g.fillStyle = '#f3eee4'
  g.fillRect(0, 0, W, H)
  const r = rng(item.id.length * 97)
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `rgba(85,70,54,${r() * 0.045})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }
  const pad = 70
  g.strokeStyle = 'rgba(28,27,25,0.55)'
  g.lineWidth = 4
  g.strokeRect(28, 28, W - 56, H - 56)
  g.fillStyle = '#1c1b19'
  g.fillRect(pad, pad, W - pad * 2, 9)
  g.textAlign = 'left'
  g.textBaseline = 'top'
  g.font = '600 30px Inter, Helvetica, Arial, sans-serif'
  const eyebrow = (kind === 'sample' ? 'WRITING SAMPLE' : item.outlet.toUpperCase()).split('').join(' ')
  g.fillText(eyebrow, pad, pad + 38)
  g.font = '600 76px "Cormorant Garamond", Georgia, serif'
  const lines = wrap(g, item.title, W - pad * 2)
  let y = pad + 130
  for (const l of lines.slice(0, 6)) {
    g.fillText(l, pad, y)
    y += 82
  }
  g.fillStyle = '#1c1b19'
  g.fillRect(pad, H - pad - 78, 90, 4)
  g.font = 'italic 400 40px "Cormorant Garamond", Georgia, serif'
  g.fillText(kind === 'sample' ? 'Yanyou (Alan) Chen' : item.date, pad, H - pad - 56)
  return finish(c, { aniso: 16 })
}

// ---------- rug under the game table: woven linework only
export function makeRugTexture() {
  const W = 1024
  const H = 768
  const [c, g] = canvas(W, H)
  g.fillStyle = '#f4efe5'
  g.fillRect(0, 0, W, H)
  const r = rng(3)
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = `rgba(38,34,29,${r() * 0.035})`
    g.fillRect(r() * W, r() * H, 2, 1)
  }
  g.strokeStyle = 'rgba(28,27,25,0.5)'
  g.lineWidth = 8
  g.strokeRect(46, 46, W - 92, H - 92)
  g.strokeStyle = 'rgba(28,27,25,0.25)'
  g.lineWidth = 3
  g.strokeRect(70, 70, W - 140, H - 140)
  // a few diagonal weave lines, evenly spaced
  g.strokeStyle = 'rgba(28,27,25,0.08)'
  g.lineWidth = 2
  for (let x = -H; x < W + H; x += 28) {
    g.beginPath()
    g.moveTo(x, 80)
    g.lineTo(x + H - 160, H - 80)
    g.stroke()
  }
  return finish(c, { aniso: 8 })
}

// ---------- monitor wallpaper: a 4:5 portrait on a 16:9 paper desktop
export function makeScreenTexture(src) {
  const W = 1280
  const H = 720
  const [c, g] = canvas(W, H)
  g.fillStyle = '#f3efe6'
  g.fillRect(0, 0, W, H)
  const r = rng(29)
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(90,74,56,${r() * 0.045})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }

  const tex = finish(c, { aniso: 8 })
  const img = new Image()
  img.onload = () => {
    // A normal portrait ratio: 4:5, not a hard 16:9 face crop.
    const targetAspect = 4 / 5
    let cw = img.width
    let ch = cw / targetAspect
    if (ch > img.height) {
      ch = img.height
      cw = ch * targetAspect
    }
    const sx = (img.width - cw) / 2
    const sy = (img.height - ch) * 0.15
    const photoH = H * 0.86
    const photoW = photoH * targetAspect
    const x = (W - photoW) / 2
    const y = (H - photoH) / 2

    // a soft paper shadow, then the portrait
    g.save()
    g.shadowColor = 'rgba(40,30,20,0.22)'
    g.shadowBlur = 18
    g.shadowOffsetY = 10
    g.fillStyle = '#ffffff'
    g.fillRect(x, y, photoW, photoH)
    g.restore()
    g.drawImage(img, sx, sy, cw, ch, x, y, photoW, photoH)
    g.strokeStyle = 'rgba(28,27,25,0.55)'
    g.lineWidth = 2
    g.strokeRect(x + 1, y + 1, photoW - 2, photoH - 2)

    // a quiet caption on the desk paper
    g.strokeStyle = 'rgba(28,27,25,0.35)'
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(W / 2 - 72, H - 34)
    g.lineTo(W / 2 + 72, H - 34)
    g.stroke()
    g.fillStyle = 'rgba(28,27,25,0.72)'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = '500 18px "Cormorant Garamond", Georgia, serif'
    g.letterSpacing = '5px'
    g.fillText('YANYOU (ALAN) CHEN', W / 2, H - 19)
    g.letterSpacing = '0px'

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

// ---------- framed school crests on the wall facing the monitor
export function makeCrestTexture(school) {
  const W = 640
  const H = 820
  const [c, g] = canvas(W, H)
  const isUol = school === 'uol'
  const ink = '#191816'
  g.fillStyle = '#f5f0e6'
  g.fillRect(0, 0, W, H)
  const r = rng(isUol ? 71 : 97)
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(95,80,62,${r() * 0.045})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }

  const border = (inset, alpha, width) => {
    g.save()
    g.strokeStyle = `rgba(25,24,22,${alpha})`
    g.lineWidth = width
    const j = () => (r() - 0.5) * 3
    g.beginPath()
    g.moveTo(inset + j(), inset + j())
    g.lineTo(W - inset + j(), inset + j())
    g.lineTo(W - inset + j(), H - inset + j())
    g.lineTo(inset + j(), H - inset + j())
    g.closePath()
    g.stroke()
    g.restore()
  }
  border(26, 0.55, 5)
  border(40, 0.22, 2)

  g.fillStyle = 'rgba(25,24,22,0.72)'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '600 20px Inter, Helvetica, Arial, sans-serif'
  g.letterSpacing = '9px'
  g.fillText('ALUMNI', W / 2, 92)
  g.letterSpacing = '0px'

  // shield
  const sx = W / 2
  const sy = 330
  const sw = 220
  const sh = 280
  const shield = () => {
    g.beginPath()
    g.moveTo(sx - sw / 2, sy - sh / 2)
    g.lineTo(sx + sw / 2, sy - sh / 2)
    g.lineTo(sx + sw / 2, sy + 30)
    g.quadraticCurveTo(sx + sw / 2, sy + sh / 2, sx, sy + sh / 2 + 26)
    g.quadraticCurveTo(sx - sw / 2, sy + sh / 2, sx - sw / 2, sy + 30)
    g.closePath()
  }
  g.save()
  shield()
  g.clip()
  g.strokeStyle = 'rgba(25,24,22,0.16)'
  g.lineWidth = 2
  for (let x = sx - sw; x < sx + sw; x += 12) {
    g.beginPath()
    g.moveTo(x, sy - sh / 2)
    g.lineTo(x + sh, sy + sh / 2)
    g.stroke()
  }
  g.restore()
  g.strokeStyle = ink
  g.lineWidth = 6
  shield()
  g.stroke()

  if (isUol) {
    // open book + a little torch
    g.strokeStyle = ink
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(sx, sy - 25)
    g.quadraticCurveTo(sx - 30, sy - 52, sx - 82, sy - 32)
    g.lineTo(sx - 82, sy + 46)
    g.quadraticCurveTo(sx - 30, sy + 28, sx, sy + 48)
    g.quadraticCurveTo(sx + 30, sy + 28, sx + 82, sy + 46)
    g.lineTo(sx + 82, sy - 32)
    g.quadraticCurveTo(sx + 30, sy - 52, sx, sy - 25)
    g.stroke()
    g.beginPath()
    g.moveTo(sx, sy - 25)
    g.lineTo(sx, sy + 48)
    g.stroke()
    for (let i = 0; i < 4; i++) {
      g.strokeStyle = `rgba(25,24,22,${0.32 - i * 0.04})`
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(sx - 62 + i * 7, sy - 12)
      g.lineTo(sx - 14, sy - 12 + i * 11)
      g.stroke()
      g.beginPath()
      g.moveTo(sx + 62 - i * 7, sy - 12)
      g.lineTo(sx + 14, sy - 12 + i * 11)
      g.stroke()
    }
    // torch above the book
    g.strokeStyle = ink
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(sx, sy - 96)
    g.lineTo(sx, sy - 150)
    g.stroke()
    g.beginPath()
    g.moveTo(sx - 16, sy - 146)
    g.quadraticCurveTo(sx - 8, sy - 184, sx, sy - 198)
    g.quadraticCurveTo(sx + 12, sy - 176, sx + 18, sy - 146)
    g.closePath()
    g.stroke()
  } else {
    // a stylised lion of Singapore, drawn as a sun-mane medallion
    const lx = sx
    const ly = sy + 2
    g.strokeStyle = ink
    g.lineWidth = 5
    g.beginPath()
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2
      const r0 = 86
      const r1 = i % 2 === 0 ? 106 : 92
      const x = lx + Math.cos(a) * r1
      const y = ly + Math.sin(a) * r1
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)
      const a2 = ((i + 1) / 18) * Math.PI * 2
      g.lineTo(lx + Math.cos(a2) * r0, ly + Math.sin(a2) * r0)
    }
    g.closePath()
    g.stroke()
    g.lineWidth = 4
    g.beginPath()
    g.ellipse(lx, ly + 2, 52, 62, 0, 0, Math.PI * 2)
    g.stroke()
    // ears
    g.beginPath()
    g.moveTo(lx - 38, ly - 54)
    g.lineTo(lx - 62, ly - 88)
    g.lineTo(lx - 20, ly - 72)
    g.stroke()
    g.beginPath()
    g.moveTo(lx + 38, ly - 54)
    g.lineTo(lx + 62, ly - 88)
    g.lineTo(lx + 20, ly - 72)
    g.stroke()
    // eyes + nose + whiskers
    g.fillStyle = ink
    g.beginPath()
    g.arc(lx - 18, ly - 14, 5, 0, Math.PI * 2)
    g.arc(lx + 18, ly - 14, 5, 0, Math.PI * 2)
    g.fill()
    g.beginPath()
    g.moveTo(lx, ly + 2)
    g.lineTo(lx - 7, ly + 12)
    g.lineTo(lx + 7, ly + 12)
    g.closePath()
    g.fill()
    g.strokeStyle = 'rgba(25,24,22,0.6)'
    g.lineWidth = 2
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(lx + s * 8, ly + 20)
      g.lineTo(lx + s * 42, ly + 16)
      g.stroke()
      g.beginPath()
      g.moveTo(lx + s * 8, ly + 26)
      g.lineTo(lx + s * 40, ly + 32)
      g.stroke()
    }
    // sea
    g.strokeStyle = ink
    g.lineWidth = 3
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.moveTo(sx - 70, sy + 82 + i * 9)
      g.quadraticCurveTo(sx - 35, sy + 72 + i * 9, sx, sy + 82 + i * 9)
      g.quadraticCurveTo(sx + 35, sy + 92 + i * 9, sx + 70, sy + 82 + i * 9)
      g.stroke()
    }
  }

  // school initials banner under the shield
  g.fillStyle = '#f5f0e6'
  g.strokeStyle = ink
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(sx - 98, sy + sh / 2 + 30)
  g.lineTo(sx + 98, sy + sh / 2 + 30)
  g.lineTo(sx + 78, sy + sh / 2 + 86)
  g.lineTo(sx - 78, sy + sh / 2 + 86)
  g.closePath()
  g.fill()
  g.stroke()
  g.fillStyle = ink
  g.font = '700 48px "Cormorant Garamond", Georgia, serif'
  g.fillText(isUol ? 'UOL' : 'NUS · LKY', sx, sy + sh / 2 + 60)

  // school name
  g.fillStyle = ink
  if (isUol) {
    g.font = '700 44px "Cormorant Garamond", Georgia, serif'
    g.fillText('UNIVERSITY OF LONDON', W / 2, 612)
    g.font = '400 18px Inter, Helvetica, Arial, sans-serif'
    g.fillStyle = 'rgba(25,24,22,0.7)'
    g.fillText('LONDON', W / 2, 646)
  } else {
    g.font = '700 36px "Cormorant Garamond", Georgia, serif'
    g.fillText('NATIONAL UNIVERSITY', W / 2, 602)
    g.fillText('OF SINGAPORE', W / 2, 642)
    g.font = '600 19px Inter, Helvetica, Arial, sans-serif'
    g.fillStyle = 'rgba(25,24,22,0.7)'
    g.fillText('LEE KUAN YEW SCHOOL OF PUBLIC POLICY', W / 2, 674)
  }

  // seal
  g.strokeStyle = ink
  g.lineWidth = 3
  g.beginPath()
  g.arc(W - 96, H - 92, 40, 0, Math.PI * 2)
  g.stroke()
  g.beginPath()
  g.arc(W - 96, H - 92, 31, 0, Math.PI * 2)
  g.stroke()
  g.save()
  g.beginPath()
  g.arc(W - 96, H - 92, 31, 0, Math.PI * 2)
  g.clip()
  g.strokeStyle = 'rgba(25,24,22,0.3)'
  g.lineWidth = 2
  for (let x = W - 140; x < W - 40; x += 8) {
    g.beginPath()
    g.moveTo(x, H - 140)
    g.lineTo(x + 60, H - 40)
    g.stroke()
  }
  g.restore()
  g.fillStyle = ink
  g.font = '600 13px Inter, Helvetica, Arial, sans-serif'
  g.fillText(isUol ? 'UOL' : 'ALUMNI', W - 96, H - 92)

  g.textAlign = 'left'
  g.fillStyle = 'rgba(25,24,22,0.6)'
  g.font = 'italic 16px "Cormorant Garamond", Georgia, serif'
  g.fillText(isUol ? 'London' : 'Singapore', 60, H - 82)
  return finish(c, { aniso: 16 })
}

// ---------- small header card above the three writing shelves
export function makeShelfHeaderTexture() {
  const W = 1024
  const H = 200
  const [c, g] = canvas(W, H)
  g.fillStyle = '#1c1b19'
  g.fillRect(0, 0, W, H)
  const r = rng(808)
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(243,239,230,${r() * 0.05})`
    g.fillRect(r() * W, r() * H, 1 + r() * 2, 1)
  }
  g.strokeStyle = 'rgba(243,239,230,0.55)'
  g.lineWidth = 4
  g.strokeRect(14, 14, W - 28, H - 28)
  g.fillStyle = '#f3efe6'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '700 92px "Cormorant Garamond", Georgia, serif'
  g.letterSpacing = '5px'
  g.fillText('SELECTED WRITINGS', W / 2, 78)
  g.letterSpacing = '0px'
  g.font = '500 40px Inter, Helvetica, Arial, sans-serif'
  g.fillStyle = 'rgba(243,239,230,0.78)'
  g.fillText('JOURNAL  ·  OP-EDS  ·  WRITING SAMPLES', W / 2, 146)
  return finish(c, { aniso: 16 })
}

// ---------- official university lockups, printed large onto a white plate
export function makeLogoPlateTexture(src) {
  const W = 1024
  const H = 640
  const [c, g] = canvas(W, H)
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  const tex = finish(c, { aniso: 16 })
  const img = new Image()
  img.onload = () => {
    const pad = 40
    const s = Math.min((W - pad * 2) / img.width, (H - pad * 2) / img.height)
    const dw = img.width * s
    const dh = img.height * s
    g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh)
    g.strokeStyle = 'rgba(28,27,25,0.35)'
    g.lineWidth = 3
    g.strokeRect(24, 24, W - 48, H - 48)
    tex.needsUpdate = true
  }
  img.src = src
  return tex
}

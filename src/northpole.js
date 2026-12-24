// Paints the North Pole around the card. Each layer is drawn for the current screen shape, so
// the landmarks stay visible beside the card on a wide screen and above and below it on a phone.
// Lamps go on their own canvas, so the shader can dim them by day.
import { CanvasTexture } from 'three'

const SNOW = '#f4f8ff'
const SHADE = '#c9d8ee'

function layer() {
  const make = () => {
    const canvas = document.createElement('canvas')
    const texture = new CanvasTexture(canvas)
    texture.premultiplyAlpha = true
    texture.generateMipmaps = false
    texture.minFilter = 1006 // LinearFilter
    return { canvas, texture, ctx: canvas.getContext('2d') }
  }
  return { paint: make(), lamps: make() }
}

const between = (a, b, n) => a + (b - a) * (((Math.sin(n * 127.1) * 43758.5453) % 1) + 1) % 1

function ridge(ctx, w, h, y, height, seed, fill) {
  ctx.beginPath()
  ctx.moveTo(0, h)
  for (let i = 0; i <= 80; i++) {
    const x = i / 80
    ctx.lineTo(x * w, y - height * (0.5 + 0.3 * Math.sin(x * 5 + seed) + 0.2 * Math.sin(x * 11 + seed * 2.3)))
  }
  ctx.lineTo(w, h)
  ctx.fillStyle = fill
  ctx.fill()
}

function mountain(ctx, x, base, width, height) {
  const peak = base - height
  ctx.fillStyle = '#9fb6dc'
  ctx.beginPath()
  ctx.moveTo(x - width, base)
  ctx.lineTo(x, peak)
  ctx.lineTo(x + width, base)
  ctx.fill()
  ctx.fillStyle = '#7d97c6'
  ctx.beginPath()
  ctx.moveTo(x, peak)
  ctx.lineTo(x + width, base)
  ctx.lineTo(x + width * 0.12, base)
  ctx.lineTo(x - width * 0.06, base - height * 0.45)
  ctx.fill()
  ctx.fillStyle = SNOW
  ctx.beginPath()
  ctx.moveTo(x, peak)
  ctx.lineTo(x + width * 0.34, peak + height * 0.34)
  ctx.lineTo(x + width * 0.17, peak + height * 0.28)
  ctx.lineTo(x + width * 0.05, peak + height * 0.42)
  ctx.lineTo(x - width * 0.13, peak + height * 0.27)
  ctx.lineTo(x - width * 0.34, peak + height * 0.34)
  ctx.fill()
}

function pine(ctx, x, base, s) {
  ctx.fillStyle = '#6b4a45'
  ctx.fillRect(x - s * 0.04, base - s * 0.14, s * 0.08, s * 0.16)
  for (let i = 0; i < 4; i++) {
    const y = base - s * (0.1 + i * 0.2)
    const w = s * (0.34 - i * 0.065)
    const tip = y - s * 0.36
    ctx.fillStyle = '#2f7a73'
    ctx.beginPath()
    ctx.moveTo(x - w, y)
    ctx.quadraticCurveTo(x, y + s * 0.07, x + w, y)
    ctx.quadraticCurveTo(x + w * 0.25, y - s * 0.14, x, tip)
    ctx.quadraticCurveTo(x - w * 0.25, y - s * 0.14, x - w, y)
    ctx.fill()
    ctx.fillStyle = SNOW
    ctx.beginPath()
    ctx.moveTo(x - w * 0.62, y - s * 0.07)
    ctx.quadraticCurveTo(x - w * 0.3, y - s * 0.02, x - w * 0.12, y - s * 0.085)
    ctx.quadraticCurveTo(x + w * 0.12, y - s * 0.03, x + w * 0.42, y - s * 0.1)
    ctx.quadraticCurveTo(x + w * 0.2, y - s * 0.17, x, tip)
    ctx.quadraticCurveTo(x - w * 0.25, y - s * 0.17, x - w * 0.62, y - s * 0.07)
    ctx.fill()
  }
}

function glow(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, colour)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

const BULBS = ['#ff5a5f', '#ffd166', '#5fe0a0', '#6fc3ff']

function bulbs({ paint, lamps }, x0, y0, x1, y1, sag, n, r) {
  const at = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + sag * 4 * k * (1 - k)]
  paint.beginPath()
  for (let i = 0; i <= 24; i++) paint.lineTo(...at(i / 24))
  paint.strokeStyle = '#3f4f78'
  paint.lineWidth = r * 0.45
  paint.stroke()
  for (let i = 1; i < n; i++) {
    const [x, y] = at(i / n)
    paint.fillStyle = BULBS[i % 4]
    paint.beginPath()
    paint.arc(x, y + r, r, 0, 7)
    paint.fill()
    glow(lamps, x, y + r, r * 5, `${BULBS[i % 4]}aa`)
  }
}

function lit(both, x, y, w, h, arch = 0) {
  const { paint, lamps } = both
  for (const ctx of [paint, lamps]) {
    ctx.fillStyle = ctx === paint ? '#ffd98a' : 'rgba(255,196,96,.75)'
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - h, w, h, [arch, arch, 0, 0])
    ctx.fill()
  }
  glow(lamps, x, y - h / 2, Math.max(w, h) * 1.7, 'rgba(255,170,70,.4)')
  paint.strokeStyle = '#7a4335'
  paint.lineWidth = Math.max(1, w * 0.09)
  paint.beginPath()
  paint.roundRect(x - w / 2, y - h, w, h, [arch, arch, 0, 0])
  paint.moveTo(x, y - h)
  paint.lineTo(x, y)
  paint.moveTo(x - w / 2, y - h / 2)
  paint.lineTo(x + w / 2, y - h / 2)
  paint.stroke()
}

function cabin(both, x, base, s, { wall = '#b4553f', door = '#2f7a73', sign } = {}) {
  const { paint: ctx, lamps } = both
  // Pool of light on the snow
  lamps.save()
  lamps.translate(x, base + s * 0.05)
  lamps.scale(1, 0.25)
  glow(lamps, 0, 0, s * 0.95, 'rgba(255,170,80,.34)')
  lamps.restore()
  ctx.fillStyle = '#8c5a4a'
  ctx.fillRect(x + s * 0.2, base - s * 1.02, s * 0.14, s * 0.4)
  ctx.fillStyle = SNOW
  ctx.beginPath()
  ctx.roundRect(x + s * 0.175, base - s * 1.07, s * 0.19, s * 0.09, s * 0.04)
  ctx.fill()
  // Smoke
  for (let i = 0; i < 5; i++) {
    glow(ctx, x + s * (0.28 + i * 0.05 + 0.04 * Math.sin(i * 2)), base - s * (1.16 + i * 0.12), s * (0.12 + i * 0.03), `rgba(235,240,250,${0.62 - i * 0.1})`)
  }
  ctx.fillStyle = wall
  ctx.beginPath()
  ctx.moveTo(x - s * 0.42, base)
  ctx.lineTo(x - s * 0.42, base - s * 0.45)
  ctx.lineTo(x, base - s * 0.88)
  ctx.lineTo(x + s * 0.42, base - s * 0.45)
  ctx.lineTo(x + s * 0.42, base)
  ctx.fill()
  ctx.strokeStyle = 'rgba(60,20,40,.18)'
  ctx.lineWidth = s * 0.012
  for (let i = 1; i < 6; i++) {
    ctx.beginPath()
    ctx.moveTo(x - s * 0.42, base - s * 0.09 * i)
    ctx.lineTo(x + s * 0.42, base - s * 0.09 * i)
    ctx.stroke()
  }
  // Snowy roof with soft drips
  ctx.fillStyle = SHADE
  ctx.beginPath()
  ctx.moveTo(x, base - s * 0.98)
  ctx.lineTo(x + s * 0.6, base - s * 0.4)
  ctx.lineTo(x + s * 0.5, base - s * 0.3)
  ctx.lineTo(x, base - s * 0.76)
  ctx.lineTo(x - s * 0.5, base - s * 0.3)
  ctx.lineTo(x - s * 0.6, base - s * 0.4)
  ctx.fill()
  ctx.strokeStyle = SNOW
  ctx.lineWidth = s * 0.13
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(x - s * 0.54, base - s * 0.41)
  ctx.lineTo(x, base - s * 0.93)
  ctx.lineTo(x + s * 0.54, base - s * 0.41)
  ctx.stroke()
  for (const side of [-1, 1]) {
    bulbs(both, x + side * s * 0.5, base - s * 0.34, x, base - s * 0.8, s * 0.015, 6, s * 0.022)
    lit(both, x + side * s * 0.26, base - s * 0.17, s * 0.17, s * 0.18)
  }
  ctx.fillStyle = door
  ctx.beginPath()
  ctx.roundRect(x - s * 0.095, base - s * 0.34, s * 0.19, s * 0.34, [s * 0.09, s * 0.09, 0, 0])
  ctx.fill()
  ctx.strokeStyle = '#3aa66a'
  ctx.lineWidth = s * 0.028
  ctx.beginPath()
  ctx.arc(x, base - s * 0.22, s * 0.05, 0, 7)
  ctx.stroke()
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.arc(x, base - s * 0.17, s * 0.018, 0, 7)
  ctx.fill()
  if (sign) {
    ctx.font = `${s * 0.12}px Neucha, cursive`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const width = ctx.measureText(sign).width + s * 0.1
    ctx.fillStyle = '#6b3f33'
    ctx.beginPath()
    ctx.roundRect(x - width / 2, base - s * 0.55, width, s * 0.155, s * 0.03)
    ctx.fill()
    ctx.fillStyle = '#ffe9bd'
    ctx.fillText(sign, x, base - s * 0.47)
    Object.assign(lamps, { font: ctx.font, textAlign: 'center', textBaseline: 'middle', fillStyle: 'rgba(255,226,160,.85)' })
    lamps.fillText(sign, x, base - s * 0.47)
  }
  ctx.fillStyle = SNOW
  ctx.beginPath()
  ctx.ellipse(x, base + s * 0.02, s * 0.56, s * 0.05, 0, 0, 7)
  ctx.fill()
}

const RED = '#d8283c'

function pole(both, x, base, s) {
  const { paint: ctx, lamps } = both
  const w = s * 0.095
  const top = base - s
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x - w / 2, top, w, s, w * 0.3)
  ctx.clip()
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - w, top, w * 2, s)
  ctx.fillStyle = RED
  for (let y = top - w; y < base + w; y += w * 1.5) {
    ctx.beginPath()
    ctx.moveTo(x - w, y + w * 1.1)
    ctx.lineTo(x + w, y - w * 0.3)
    ctx.lineTo(x + w, y + w * 0.45)
    ctx.lineTo(x - w, y + w * 1.85)
    ctx.fill()
  }
  const shade = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  shade.addColorStop(0, 'rgba(40,40,110,0)')
  shade.addColorStop(1, 'rgba(40,40,110,.34)')
  ctx.fillStyle = shade
  ctx.fillRect(x - w, top, w * 2, s)
  ctx.restore()
  // Lamp on top
  ctx.fillStyle = '#ffd98a'
  ctx.beginPath()
  ctx.arc(x, top - w * 0.55, w * 0.8, 0, 7)
  ctx.fill()
  glow(lamps, x, top - w * 0.55, w * 5, 'rgba(255,190,90,.85)')
  // Arrow board
  const bw = s * 0.62
  const bh = s * 0.2
  const by = top + s * 0.14
  ctx.save()
  ctx.translate(x, by + bh / 2)
  ctx.rotate(-0.05)
  ctx.fillStyle = '#8a5340'
  ctx.beginPath()
  ctx.moveTo(-bw * 0.62, 0)
  ctx.lineTo(-bw * 0.46, -bh / 2)
  ctx.lineTo(bw * 0.5, -bh / 2)
  ctx.lineTo(bw * 0.5, bh / 2)
  ctx.lineTo(-bw * 0.46, bh / 2)
  ctx.fill()
  ctx.fillStyle = SNOW
  ctx.beginPath()
  ctx.roundRect(-bw * 0.47, -bh * 0.62, bw * 0.99, bh * 0.22, bh * 0.1)
  ctx.fill()
  ctx.fillStyle = '#fff3d6'
  ctx.font = `${bh * 0.72}px Neucha, cursive`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('North Pole', 0, bh * 0.08, bw * 0.9)
  lamps.save()
  lamps.setTransform(ctx.getTransform())
  Object.assign(lamps, { font: ctx.font, textAlign: 'center', textBaseline: 'middle', fillStyle: 'rgba(255,226,160,.85)' })
  lamps.fillText('North Pole', 0, bh * 0.08, bw * 0.9)
  lamps.restore()
  ctx.restore()
  ctx.fillStyle = SNOW
  ctx.beginPath()
  ctx.ellipse(x, base, s * 0.17, s * 0.045, 0, 0, 7)
  ctx.fill()
}

function snowman(ctx, x, base, s) {
  const orb = (y, r) => {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, '#bccfea')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 7)
    ctx.fill()
  }
  ctx.strokeStyle = '#6b4a45'
  ctx.lineWidth = s * 0.022
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - s * 0.17, base - s * 0.47)
  ctx.lineTo(x - s * 0.4, base - s * 0.66)
  ctx.moveTo(x + s * 0.17, base - s * 0.47)
  ctx.lineTo(x + s * 0.4, base - s * 0.6)
  ctx.stroke()
  orb(base - s * 0.18, s * 0.23)
  orb(base - s * 0.47, s * 0.175)
  orb(base - s * 0.71, s * 0.135)
  ctx.fillStyle = '#28304f'
  for (const [dx, y, r] of [[-0.05, 0.74, 0.016], [0.05, 0.74, 0.016], [0, 0.52, 0.016], [0, 0.44, 0.016]]) {
    ctx.beginPath()
    ctx.arc(x + s * dx, base - s * y, s * r, 0, 7)
    ctx.fill()
  }
  ctx.strokeStyle = '#28304f'
  ctx.lineWidth = s * 0.012
  ctx.beginPath()
  ctx.arc(x, base - s * 0.69, s * 0.065, 0.4, 2.74)
  ctx.stroke()
  ctx.fillStyle = '#ff9138'
  ctx.beginPath()
  ctx.moveTo(x, base - s * 0.725)
  ctx.lineTo(x + s * 0.13, base - s * 0.695)
  ctx.lineTo(x, base - s * 0.68)
  ctx.fill()
  ctx.fillStyle = RED
  ctx.beginPath()
  ctx.roundRect(x - s * 0.135, base - s * 0.62, s * 0.27, s * 0.06, s * 0.03)
  ctx.roundRect(x + s * 0.05, base - s * 0.6, s * 0.06, s * 0.19, s * 0.02)
  ctx.fill()
  ctx.fillStyle = '#28304f'
  ctx.beginPath()
  ctx.roundRect(x - s * 0.15, base - s * 0.85, s * 0.3, s * 0.035, s * 0.015)
  ctx.roundRect(x - s * 0.095, base - s * 1.03, s * 0.19, s * 0.19, s * 0.02)
  ctx.fill()
  ctx.fillStyle = RED
  ctx.fillRect(x - s * 0.095, base - s * 0.895, s * 0.19, s * 0.04)
}

function igloo(both, x, base, s) {
  const { paint: ctx } = both
  const g = ctx.createLinearGradient(x - s / 2, 0, x + s / 2, 0)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(1, '#b3c8e8')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, base, s * 0.46, Math.PI, 0)
  ctx.fill()
  ctx.strokeStyle = 'rgba(90,120,175,.4)'
  ctx.lineWidth = s * 0.012
  for (const r of [0.15, 0.3]) {
    const half = Math.sqrt(0.46 ** 2 - r ** 2)
    ctx.beginPath()
    ctx.moveTo(x - s * half, base - s * r)
    ctx.quadraticCurveTo(x, base - s * (r + 0.03), x + s * half, base - s * r)
    ctx.stroke()
  }
  ctx.fillStyle = SHADE
  ctx.beginPath()
  ctx.arc(x - s * 0.08, base, s * 0.2, Math.PI, 0)
  ctx.fill()
  lit(both, x - s * 0.08, base, s * 0.24, s * 0.14, s * 0.12)
}

export function createNorthPole() {
  const layers = [layer(), layer(), layer()]

  function draw(width, height, quality) {
    const w = Math.round(width * quality)
    const h = Math.round(height * quality)
    const pens = layers.map(({ paint, lamps }) => {
      for (const part of [paint, lamps]) {
        part.canvas.width = w
        part.canvas.height = h
        part.texture.dispose()
        part.texture.needsUpdate = true
      }
      return { paint: paint.ctx, lamps: lamps.ctx }
    })
    const [far, mid, near] = pens
    const tall = w / h < 0.85
    const u = tall ? w * 0.9 : Math.min(h, w * 0.62)
    const snowfield = (ctx, y0, a, b) => {
      const g = ctx.createLinearGradient(0, y0, 0, h)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      return g
    }

    // Far: mountains and the horizon
    const sky = h * (tall ? 0.34 : 0.47)
    for (const [x, k] of [[0.06, 0.24], [0.27, 0.17], [0.5, 0.21], [0.72, 0.16], [0.93, 0.25]]) mountain(far.paint, w * x, sky + u * 0.03, u * k * 1.05, u * k)
    ridge(far.paint, w, h, sky + u * 0.03, u * 0.06, 1.3, snowfield(far.paint, sky, '#dfeafb', '#b9cdec'))
    for (let i = 0; i < 26; i++) {
      const x = i / 25 + between(-0.015, 0.015, i)
      pine(far.paint, w * x, sky + u * between(0.015, 0.04, i + 9), u * between(0.05, 0.09, i + 3))
    }

    // Middle: the village
    const town = sky + u * (tall ? 0.09 : 0.13)
    ridge(mid.paint, w, h, town, u * 0.08, 4, snowfield(mid.paint, town, '#edf4ff', '#c3d5f0'))
    if (tall) {
      cabin(mid, w * 0.13, town + u * 0.03, u * 0.16)
      cabin(mid, w * 0.34, town - u * 0.01, u * 0.12, { wall: '#4f7fb0', door: '#a83a3f' })
      igloo(mid, w * 0.88, town + u * 0.02, u * 0.16)
    } else {
      cabin(mid, w * 0.055, town + u * 0.05, u * 0.2, { wall: '#4f7fb0', door: '#a83a3f' })
      cabin(mid, w * 0.175, town + u * 0.13, u * 0.25)
      pine(mid.paint, w * 0.115, town + u * 0.08, u * 0.17)
      pine(mid.paint, w * 0.255, town + u * 0.1, u * 0.15)
      igloo(mid, w * 0.955, town + u * 0.05, u * 0.19)
      pine(mid.paint, w * 0.79, town + u * 0.01, u * 0.13)
      pine(mid.paint, w * 0.9, town, u * 0.16)
    }

    // Near: the drift in front
    const drift = h * (tall ? 0.8 : 0.83)
    ridge(near.paint, w, h, drift, u * 0.07, 2.2, snowfield(near.paint, drift - u * 0.05, '#ffffff', '#cbdaf2'))
    if (tall) {
      cabin(near, w * 0.23, drift + u * 0.09, u * 0.36, { sign: 'Workshop' })
      snowman(near.paint, w * 0.56, drift + u * 0.1, u * 0.22)
      pole(near, w * 0.83, drift + u * 0.1, u * 0.42)
      pine(near.paint, w * 0.02, drift + u * 0.06, u * 0.26)
      pine(near.paint, w * 0.98, drift + u * 0.03, u * 0.24)
    } else {
      cabin(near, w * 0.865, drift + u * 0.0, u * 0.34, { sign: "Santa's workshop" })
      pine(near.paint, w * 0.985, drift + u * 0.03, u * 0.34)
      pole(near, w * 0.3, drift + u * 0.11, u * 0.36)
      snowman(near.paint, w * 0.135, drift + u * 0.08, u * 0.24)
      pine(near.paint, w * 0.02, drift + u * 0.05, u * 0.36)
    }
  }

  return { layers, draw }
}

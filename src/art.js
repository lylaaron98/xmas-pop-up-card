// Everything drawn with a 2D canvas: the writing, the cover and the gift wrap.
import { CanvasTexture } from 'three'

const FONT = 'Neucha, "Comic Neue", "PingFang SC", "Noto Sans CJK SC", cursive'

export function canvasTexture(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const texture = new CanvasTexture(canvas)
  texture.anisotropy = 8
  return { ctx: canvas.getContext('2d'), texture, w, h }
}

function wrap(ctx, text, width) {
  const lines = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(/(?<=\s)/)) {
      if (ctx.measureText((line + word).trimEnd()).width <= width) {
        line += word
        continue
      }
      if (line) lines.push(line.trimEnd())
      line = ''
      // Break words that are wider than the card, and scripts without spaces.
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    lines.push(line.trimEnd())
  }
  return lines
}

// Narrow the column as far as the line count allows, so no line is left with one stray word.
function balance(ctx, text, width) {
  const count = wrap(ctx, text, width).length
  let best = width
  while (best > width * 0.5 && wrap(ctx, text, best * 0.97).length === count) best *= 0.97
  return wrap(ctx, text, best)
}

function fitLine(ctx, text, size, width) {
  ctx.font = `${size}px ${FONT}`
  const measured = ctx.measureText(text).width
  if (measured > width) ctx.font = `${(size * width) / measured}px ${FONT}`
}

// Returns the button's box in texture space (0 to 1) so taps on it can be recognised.
export function drawMessage(tex, card) {
  const { ctx, w, h } = tex
  const top = h * 0.29
  const bottom = h * 0.95
  const pillH = card.button ? 150 : 0
  const pillGap = card.button ? 60 : 0
  const room = bottom - top - pillH - pillGap
  let size = 160
  let lines
  let lead
  do {
    size -= 4
    lead = size * 1.12
    ctx.font = `${size}px ${FONT}`
    lines = [
      ...(card.greeting ? wrap(ctx, card.greeting, w * 0.84) : []),
      ...(card.message ? balance(ctx, card.message, w * 0.84) : []),
      ...(card.from ? wrap(ctx, card.from, w * 0.84) : []),
    ]
  } while (lines.length * lead > room && size > 40)

  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(20,40,90,.45)'
  ctx.shadowBlur = 14
  let y = top + (room - lines.length * lead) / 2 + lead / 2
  for (const line of lines) {
    ctx.fillText(line, w / 2, y)
    y += lead
  }
  if (!card.button) {
    tex.texture.needsUpdate = true
    return null
  }
  fitLine(ctx, card.button, 104, w * 0.6)
  const pillW = Math.max(ctx.measureText(card.button).width + 150, 420)
  const pillY = y - lead / 2 + pillGap
  ctx.beginPath()
  ctx.roundRect((w - pillW) / 2, pillY, pillW, pillH, pillH / 2)
  ctx.fillStyle = '#eef6ff'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#3a6299'
  ctx.fillText(card.button, w / 2, pillY + pillH / 2 + 4)
  tex.texture.needsUpdate = true
  return { x0: (w - pillW) / 2 / w, x1: (w + pillW) / 2 / w, y0: 1 - (pillY + pillH) / h, y1: 1 - pillY / h }
}

function paperTree(ctx, x, base, height, width, alpha) {
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(x, base - height)
    for (let i = 1; i <= 4; i++) {
      const tipX = x + side * width * (i / 4) ** 0.85
      const tipY = base - height * (1 - i / 4)
      ctx.quadraticCurveTo(x + side * width * 0.3 * (i / 4), tipY - height * 0.07, tipX, tipY)
      ctx.lineTo(x + side * width * 0.55 * (i / 4), tipY - height * 0.015)
    }
    ctx.lineTo(x, base)
    ctx.fillStyle = `rgba(255,255,255,${side < 0 ? alpha : alpha * 0.68})`
    ctx.fill()
  }
}

function star(ctx, x, y, r) {
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 - Math.PI / 2
    const q = i % 2 ? r * 0.36 : i % 4 ? r * 0.68 : r
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  ctx.closePath()
  ctx.fill()
}

export function drawCover(tex, card) {
  const { ctx, w, h } = tex
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(20,40,90,.4)'
  ctx.shadowBlur = 16
  fitLine(ctx, card.cover, 210, w * 0.8)
  ctx.fillText(card.cover, w / 2, h * 0.21)
  ctx.shadowBlur = 0

  const ground = h * 0.86
  paperTree(ctx, w * 0.3, ground, h * 0.27, w * 0.075, 0.5)
  paperTree(ctx, w * 0.71, ground, h * 0.33, w * 0.09, 0.55)
  paperTree(ctx, w * 0.5, ground, h * 0.45, w * 0.13, 0.95)
  ctx.shadowColor = '#ffb347'
  ctx.shadowBlur = 70
  ctx.fillStyle = '#fff3cf'
  star(ctx, w / 2, ground - h * 0.47, 62)
  star(ctx, w / 2, ground - h * 0.47, 62)
  ctx.shadowBlur = 0

  ctx.fillStyle = 'rgba(255,255,255,.75)'
  for (let i = 0; i < 46; i++) {
    const x = w * (0.08 + 0.84 * ((i * 0.618) % 1))
    const y = h * (0.34 + 0.5 * ((i * 0.414) % 1))
    if (Math.abs(x - w / 2) < w * 0.14) continue
    ctx.beginPath()
    ctx.arc(x, y, 3 + (i % 4) * 2, 0, 7)
    ctx.fill()
  }
  tex.texture.needsUpdate = true
}

export function promptTexture() {
  const tex = canvasTexture(768, 320)
  const { ctx } = tex
  ctx.beginPath()
  ctx.moveTo(40, 60)
  ctx.lineTo(728, 60)
  ctx.lineTo(676, 160)
  ctx.lineTo(728, 260)
  ctx.lineTo(40, 260)
  ctx.lineTo(92, 160)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 26
  ctx.strokeStyle = ctx.fillStyle = 'rgba(150,215,235,1)'
  ctx.globalAlpha = 0.34
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.font = `136px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText('Click me!', 384, 166)
  return tex.texture
}

export function giftTexture(box, ribbon, shade, isTop) {
  const { ctx, texture } = canvasTexture(128, 128)
  ctx.fillStyle = box
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = ribbon
  ctx.fillRect(46, 0, 36, 128)
  if (isTop) ctx.fillRect(0, 46, 128, 36)
  else {
    // The lid's lip
    ctx.fillStyle = 'rgba(0,0,0,.16)'
    ctx.fillRect(0, 26, 128, 6)
  }
  ctx.fillStyle = `rgba(16,12,50,${shade})`
  ctx.fillRect(0, 0, 128, 128)
  return texture
}

export function glowTexture() {
  const { ctx, texture } = canvasTexture(256, 256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.4})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return texture
}

export function starTexture() {
  const { ctx, texture } = canvasTexture(256, 256)
  ctx.fillStyle = '#fff'
  ctx.shadowColor = '#ffd27a'
  ctx.shadowBlur = 26
  star(ctx, 128, 128, 92)
  return texture
}

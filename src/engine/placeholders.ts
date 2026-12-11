/**
 * 임시 레이어(placeholder) 그리기. 실사 레이어 에셋이 준비되기 전까지 같은 장면 형식으로 쓴다.
 * 좌표는 이미지 크기에 대한 비율(0~1), 색은 중립 조명 아래의 반사율(sRGB hex).
 */
import type { PainterParams } from './types'

type Ctx = OffscreenCanvasRenderingContext2D
type Painter = (ctx: Ctx, w: number, h: number, p: PainterParams) => void

const num = (p: PainterParams, key: string, fallback: number) =>
  typeof p[key] === 'number' ? (p[key] as number) : fallback
const str = (p: PainterParams, key: string, fallback: string) =>
  typeof p[key] === 'string' ? (p[key] as string) : fallback

function seeded(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function softEllipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, opacity: number, softness: number) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(1, ry / rx)
  const g = ctx.createRadialGradient(0, 0, rx * (1 - softness) * 0.6, 0, 0, rx)
  g.addColorStop(0, `rgba(0,0,0,${opacity})`)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const sky: Painter = (ctx, w, h, p) => {
  const g = ctx.createLinearGradient(0, 0, 0, h * num(p, 'horizon', 0.6))
  g.addColorStop(0, str(p, 'top', '#6f95c4'))
  g.addColorStop(1, str(p, 'bottom', '#c9d8e6'))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const rand = seeded(num(p, 'seed', 7))
  const clouds = num(p, 'clouds', 0)
  for (let i = 0; i < clouds; i++) {
    const cx = rand() * w
    const cy = rand() * h * 0.4
    const r = (0.04 + rand() * 0.06) * w
    for (let k = 0; k < 5; k++) {
      const g2 = ctx.createRadialGradient(cx + (k - 2) * r * 0.6, cy, 0, cx + (k - 2) * r * 0.6, cy, r)
      g2.addColorStop(0, str(p, 'cloud', 'rgba(240,240,240,0.85)'))
      g2.addColorStop(1, 'rgba(240,240,240,0)')
      ctx.fillStyle = g2
      ctx.fillRect(cx - r * 3, cy - r, r * 6, r * 2)
    }
  }
  if (typeof p.sunX === 'number') {
    const sx = num(p, 'sunX', 0.5) * w
    const sy = num(p, 'sunY', 0.3) * h
    const r = num(p, 'sunR', 0.03) * w
    const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 6)
    halo.addColorStop(0, 'rgba(255,250,235,0.9)')
    halo.addColorStop(1, 'rgba(255,250,235,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

const hills: Painter = (ctx, w, h, p) => {
  const rand = seeded(num(p, 'seed', 3))
  const base = num(p, 'baseline', 0.62) * h
  const amp = num(p, 'amplitude', 0.08) * h
  const phase = rand() * 10
  const g = ctx.createLinearGradient(0, base - amp, 0, h)
  g.addColorStop(0, str(p, 'color', '#7d8f86'))
  g.addColorStop(1, str(p, 'colorLow', '#56675d'))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, h)
  for (let x = 0; x <= w; x += 4) {
    const t = x / w
    const y = base - amp * (0.6 * Math.sin(t * 5 + phase) + 0.4 * Math.sin(t * 13 + phase * 2))
    ctx.lineTo(x, y)
  }
  ctx.lineTo(w, h)
  ctx.fill()
}

const skyline: Painter = (ctx, w, h, p) => {
  const rand = seeded(num(p, 'seed', 11))
  const base = num(p, 'baseline', 0.65) * h
  const minH = num(p, 'minH', 0.12) * h
  const maxH = num(p, 'maxH', 0.4) * h
  const colors = [str(p, 'color', '#8a8d93'), str(p, 'color2', '#a3a29d'), str(p, 'color3', '#76797f')]
  const windowColor = str(p, 'windowColor', '#4a5560')
  let x = -10
  while (x < w) {
    const bw = (0.05 + rand() * 0.09) * w
    const bh = minH + rand() * (maxH - minH)
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)]
    ctx.fillRect(x, base - bh, bw, bh + h)
    ctx.fillStyle = windowColor
    const cols = Math.max(2, Math.floor(bw / 14))
    const rows = Math.floor(bh / 18)
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (rand() < 0.15) continue
        ctx.fillRect(x + 5 + (c * (bw - 10)) / cols, base - bh + 8 + r * 18, (bw - 10) / cols - 5, 9)
      }
    }
    x += bw + rand() * 6
  }
}

const ground: Painter = (ctx, w, h, p) => {
  const top = num(p, 'top', 0.65) * h
  const g = ctx.createLinearGradient(0, top, 0, h)
  g.addColorStop(0, str(p, 'far', '#8c8a80'))
  g.addColorStop(1, str(p, 'near', '#6b685f'))
  ctx.fillStyle = g
  ctx.fillRect(0, top, w, h - top)
  const lines = num(p, 'lines', 0)
  if (lines > 0) {
    ctx.strokeStyle = str(p, 'lineColor', 'rgba(255,255,255,0.35)')
    ctx.lineWidth = 3
    for (let i = 0; i < lines; i++) {
      const y = top + ((i + 1) / (lines + 1)) ** 1.6 * (h - top)
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  }
}

const trees: Painter = (ctx, w, h, p) => {
  const rand = seeded(num(p, 'seed', 5))
  const base = num(p, 'baseline', 0.66) * h
  const count = num(p, 'count', 8)
  for (let i = 0; i < count; i++) {
    const x = ((i + rand() * 0.8) / count) * w
    const th = (num(p, 'minH', 0.12) + rand() * (num(p, 'maxH', 0.25) - num(p, 'minH', 0.12))) * h
    ctx.fillStyle = str(p, 'trunk', '#5a4636')
    ctx.fillRect(x - th * 0.04, base - th * 0.45, th * 0.08, th * 0.45)
    const r = th * 0.32
    const g = ctx.createRadialGradient(x - r * 0.3, base - th * 0.7, r * 0.2, x, base - th * 0.6, r * 1.2)
    g.addColorStop(0, str(p, 'light', '#7fa36a'))
    g.addColorStop(1, str(p, 'color', '#4b6b3f'))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(x, base - th * 0.65, r, r * 1.15, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

const person: Painter = (ctx, w, h, p) => {
  const x = num(p, 'x', 0.5) * w
  const base = num(p, 'baseline', 0.9) * h
  const ph = num(p, 'height', 0.45) * h
  const shadowOpacity = num(p, 'shadowOpacity', 0.45)
  if (shadowOpacity > 0) {
    softEllipse(
      ctx,
      x + num(p, 'shadowOffset', 0.15) * ph,
      base,
      ph * num(p, 'shadowLength', 0.35),
      ph * 0.05,
      shadowOpacity,
      num(p, 'shadowSoftness', 0.3),
    )
  }
  const u = ph / 100
  // 다리
  ctx.fillStyle = str(p, 'pants', '#3d4656')
  ctx.beginPath()
  ctx.moveTo(x - 9 * u, base - 48 * u)
  ctx.lineTo(x - 13 * u, base)
  ctx.lineTo(x - 5 * u, base)
  ctx.lineTo(x, base - 30 * u)
  ctx.lineTo(x + 6 * u, base)
  ctx.lineTo(x + 14 * u, base)
  ctx.lineTo(x + 9 * u, base - 48 * u)
  ctx.fill()
  // 몸통
  ctx.fillStyle = str(p, 'shirt', '#b8483e')
  ctx.beginPath()
  ctx.roundRect(x - 12 * u, base - 82 * u, 24 * u, 38 * u, 6 * u)
  ctx.fill()
  // 팔
  ctx.fillRect(x - 17 * u, base - 79 * u, 6 * u, 30 * u)
  ctx.fillRect(x + 11 * u, base - 79 * u, 6 * u, 30 * u)
  // 머리
  ctx.fillStyle = str(p, 'skin', '#d9a98a')
  ctx.beginPath()
  ctx.arc(x, base - 90 * u, 8.5 * u, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = str(p, 'hair', '#2e2420')
  ctx.beginPath()
  ctx.arc(x, base - 92 * u, 8.5 * u, Math.PI, Math.PI * 2)
  ctx.fill()
}

const car: Painter = (ctx, w, h, p) => {
  const x = num(p, 'x', 0.3) * w
  const base = num(p, 'baseline', 0.75) * h
  const cw = num(p, 'width', 0.2) * w
  const ch = cw * 0.3
  softEllipse(ctx, x + cw / 2, base, cw * 0.55, ch * 0.12, num(p, 'shadowOpacity', 0.4), 0.3)
  ctx.fillStyle = str(p, 'body', '#2f5e8f')
  ctx.beginPath()
  ctx.roundRect(x, base - ch * 0.75, cw, ch * 0.55, ch * 0.12)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x + cw * 0.2, base - ch * 0.7)
  ctx.lineTo(x + cw * 0.32, base - ch)
  ctx.lineTo(x + cw * 0.7, base - ch)
  ctx.lineTo(x + cw * 0.84, base - ch * 0.7)
  ctx.fill()
  ctx.fillStyle = str(p, 'window', '#28323c')
  ctx.beginPath()
  ctx.moveTo(x + cw * 0.27, base - ch * 0.72)
  ctx.lineTo(x + cw * 0.35, base - ch * 0.94)
  ctx.lineTo(x + cw * 0.67, base - ch * 0.94)
  ctx.lineTo(x + cw * 0.78, base - ch * 0.72)
  ctx.fill()
  ctx.fillStyle = '#1d1d1d'
  for (const wx of [0.22, 0.78]) {
    ctx.beginPath()
    ctx.arc(x + cw * wx, base - ch * 0.2, ch * 0.2, 0, Math.PI * 2)
    ctx.fill()
  }
}

const grass: Painter = (ctx, w, h, p) => {
  const rand = seeded(num(p, 'seed', 9))
  const top = num(p, 'top', 0.82) * h
  const color = str(p, 'color', '#5f7f45')
  const flower = str(p, 'flower', '#d9c35a')
  const blades = num(p, 'blades', 160)
  ctx.lineCap = 'round'
  for (let i = 0; i < blades; i++) {
    const x = rand() * w
    const bh = (h - top) * (0.5 + rand() * 0.8)
    ctx.strokeStyle = color
    ctx.lineWidth = 3 + rand() * 4
    ctx.beginPath()
    ctx.moveTo(x, h + 5)
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 30, h - bh * 0.5, x + (rand() - 0.5) * 50, h - bh)
    ctx.stroke()
    if (rand() < 0.12) {
      ctx.fillStyle = flower
      ctx.beginPath()
      ctx.arc(x, h - bh, 6 + rand() * 6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

const room: Painter = (ctx, w, h, p) => {
  const horizon = num(p, 'horizon', 0.72) * h
  const wall = ctx.createLinearGradient(0, 0, 0, horizon)
  wall.addColorStop(0, str(p, 'wallTop', '#c9c2b5'))
  wall.addColorStop(1, str(p, 'wall', '#ddd6c8'))
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, w, horizon)
  const floor = ctx.createLinearGradient(0, horizon, 0, h)
  floor.addColorStop(0, str(p, 'floorFar', '#8a6f55'))
  floor.addColorStop(1, str(p, 'floor', '#6d5541'))
  ctx.fillStyle = floor
  ctx.fillRect(0, horizon, w, h - horizon)
  ctx.fillStyle = str(p, 'baseboard', '#efebe3')
  ctx.fillRect(0, horizon - 8, w, 8)
  const boards = num(p, 'boards', 0)
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'
  for (let i = 1; i < boards; i++) {
    const x = (i / boards) * w
    ctx.beginPath()
    ctx.moveTo(w / 2 + (x - w / 2) * 0.6, horizon)
    ctx.lineTo(w / 2 + (x - w / 2) * 1.6, h)
    ctx.stroke()
  }
}

const rect: Painter = (ctx, w, h, p) => {
  ctx.fillStyle = str(p, 'color', '#888888')
  ctx.beginPath()
  ctx.roundRect(num(p, 'x', 0) * w, num(p, 'y', 0) * h, num(p, 'w', 0.1) * w, num(p, 'h', 0.1) * h, num(p, 'radius', 0) * w)
  ctx.fill()
  if (typeof p.inner === 'string') {
    const inset = num(p, 'inset', 0.01) * w
    ctx.fillStyle = p.inner
    ctx.fillRect(num(p, 'x', 0) * w + inset, num(p, 'y', 0) * h + inset, num(p, 'w', 0.1) * w - inset * 2, num(p, 'h', 0.1) * h - inset * 2)
  }
}

const glow: Painter = (ctx, w, h, p) => {
  const x = num(p, 'x', 0.5) * w
  const y = num(p, 'y', 0.3) * h
  const r = num(p, 'r', 0.05) * w
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, str(p, 'color', '#fffaf0'))
  g.addColorStop(0.35, str(p, 'color', '#fffaf0'))
  g.addColorStop(1, 'rgba(255,250,240,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

const tubes: Painter = (ctx, w, h, p) => {
  const count = num(p, 'count', 3)
  const y = num(p, 'y', 0.06) * h
  const tw = num(p, 'w', 0.22) * w
  for (let i = 0; i < count; i++) {
    const cx = ((i + 0.5) / count) * w
    ctx.fillStyle = '#d8d8d8'
    ctx.fillRect(cx - tw / 2 - 6, y - 10, tw + 12, 22)
    ctx.fillStyle = str(p, 'color', '#ffffff')
    ctx.fillRect(cx - tw / 2, y - 4, tw, 10)
  }
}

const lamp: Painter = (ctx, w, h, p) => {
  const x = num(p, 'x', 0.2) * w
  const base = num(p, 'baseline', 0.9) * h
  const top = num(p, 'top', 0.35) * h
  ctx.fillStyle = '#2b2622'
  ctx.fillRect(x - 3, top, 6, base - top)
  ctx.fillRect(x - 22, base - 6, 44, 6)
  ctx.fillStyle = str(p, 'shade', '#efe2c6')
  ctx.beginPath()
  ctx.moveTo(x - 28, top + 10)
  ctx.lineTo(x - 48, top + 70)
  ctx.lineTo(x + 48, top + 70)
  ctx.lineTo(x + 28, top + 10)
  ctx.fill()
}

const plant: Painter = (ctx, w, h, p) => {
  const x = num(p, 'x', 0.8) * w
  const base = num(p, 'baseline', 0.95) * h
  const ph = num(p, 'height', 0.35) * h
  const rand = seeded(num(p, 'seed', 13))
  ctx.fillStyle = str(p, 'pot', '#a65e3f')
  ctx.beginPath()
  ctx.moveTo(x - ph * 0.18, base - ph * 0.3)
  ctx.lineTo(x - ph * 0.13, base)
  ctx.lineTo(x + ph * 0.13, base)
  ctx.lineTo(x + ph * 0.18, base - ph * 0.3)
  ctx.fill()
  ctx.fillStyle = str(p, 'leaf', '#4f7d45')
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.2
    const len = ph * (0.4 + rand() * 0.4)
    ctx.save()
    ctx.translate(x, base - ph * 0.3)
    ctx.rotate(a + Math.PI / 2)
    ctx.beginPath()
    ctx.ellipse(0, -len / 2, len * 0.13, len / 2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

export const PAINTERS: Record<string, Painter> = {
  sky,
  hills,
  skyline,
  ground,
  trees,
  person,
  car,
  grass,
  room,
  rect,
  glow,
  tubes,
  lamp,
  plant,
}

/**
 * Procedural stand-in for the melting iced tea frames. It is drawn from the scroll
 * progress only (no clock), so the same progress always gives the same picture and
 * stays in sync with the year counter and the stripes.
 */

type RGB = [number, number, number]

const COLD: RGB = [46, 134, 171]
const MID: RGB = [150, 120, 110]
const HOT: RGB = [228, 87, 46]

function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export function lightColor(p: number): RGB {
  return p < 0.5 ? mix(COLD, MID, p * 2) : mix(MID, HOT, (p - 0.5) * 2)
}

function rgba(c: RGB, a: number): string {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
}

// small deterministic PRNG so droplets land in the same place on every draw
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Drop {
  u: number
  v: number
  r: number
  appear: number
  runs: boolean
}
const rand = mulberry32(1981)
const DROPS: Drop[] = Array.from({ length: 70 }, () => ({
  u: rand(),
  v: 0.12 + rand() * 0.85,
  r: 0.4 + rand() * 0.9,
  appear: 0.12 + rand() * 0.75,
  runs: rand() < 0.28,
}))
const ICE = [
  { u: 0.3, v: 0.2, s: 1, rot: -0.2 },
  { u: 0.66, v: 0.17, s: 0.95, rot: 0.25 },
  { u: 0.46, v: 0.37, s: 1.05, rot: 0.1 },
  { u: 0.24, v: 0.52, s: 0.9, rot: 0.35 },
  { u: 0.7, v: 0.5, s: 0.92, rot: -0.3 },
  { u: 0.48, v: 0.66, s: 0.85, rot: -0.1 },
]

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number, progress: number): void {
  const p = Math.min(1, Math.max(0, progress))
  const light = lightColor(p)
  const melt = p * p * (3 - 2 * p)

  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, w, h)

  const H = Math.min(h * 0.58, w * 1.05)
  const W = H * 0.44
  const cx = w / 2
  const top = h * 0.5 - H * 0.56
  const bottom = top + H
  const inset = W * 0.07

  // back light
  const glow = ctx.createRadialGradient(cx, top + H * 0.45, H * 0.05, cx, top + H * 0.45, Math.max(w, h) * 0.62)
  glow.addColorStop(0, rgba(light, 0.62))
  glow.addColorStop(0.35, rgba(light, 0.2))
  glow.addColorStop(1, 'rgba(10,10,10,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // table
  const table = ctx.createLinearGradient(0, bottom, 0, h)
  table.addColorStop(0, rgba(light, 0.14))
  table.addColorStop(1, 'rgba(10,10,10,0)')
  ctx.fillStyle = table
  ctx.fillRect(0, bottom, w, h - bottom)

  // wet ring grows as it melts
  ctx.fillStyle = rgba([200, 170, 130], 0.05 + melt * 0.18)
  ctx.beginPath()
  ctx.ellipse(cx, bottom + 2, W * (0.55 + melt * 0.2), W * 0.08, 0, 0, Math.PI * 2)
  ctx.fill()

  const glassPath = () => {
    ctx.beginPath()
    ctx.moveTo(cx - W / 2, top)
    ctx.lineTo(cx + W / 2, top)
    ctx.lineTo(cx + W / 2 - inset, bottom)
    ctx.lineTo(cx - W / 2 + inset, bottom)
    ctx.closePath()
  }

  // tea
  ctx.save()
  glassPath()
  ctx.clip()
  const level = top + H * (0.2 - melt * 0.06)
  const tea = ctx.createLinearGradient(0, level, 0, bottom)
  const amber: RGB = mix([120, 52, 14], [168, 92, 38], melt)
  tea.addColorStop(0, rgba(mix(amber, light, 0.25), 0.92))
  tea.addColorStop(1, rgba([50, 20, 6], 0.96))
  ctx.fillStyle = tea
  ctx.fillRect(cx - W, level, W * 2, bottom - level)

  // ice, shrinking
  const iceSize = W * 0.34 * (1 - melt * 0.88)
  for (const cube of ICE) {
    const s = iceSize * cube.s
    if (s < 1.5) continue
    const x = cx - W / 2 + cube.u * W
    const y = level - s * 0.3 + cube.v * (bottom - level) * (1 - melt * 0.9) * 0.9
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(cube.rot * (1 - melt))
    roundRect(ctx, -s / 2, -s / 2, s, s, s * (0.16 + melt * 0.3))
    ctx.fillStyle = `rgba(235,245,255,${0.18 - melt * 0.08})`
    ctx.fill()
    ctx.strokeStyle = rgba(mix([220, 240, 255], light, 0.4), 0.5 - melt * 0.3)
    ctx.lineWidth = Math.max(1, W * 0.008)
    ctx.stroke()
    ctx.restore()
  }

  // droplets on the glass
  for (const d of DROPS) {
    if (p < d.appear) continue
    const age = Math.min(1, (p - d.appear) / 0.2)
    const slide = d.runs ? Math.max(0, p - d.appear - 0.05) * H * 0.9 : 0
    const y = top + d.v * H + slide
    if (y > bottom - 2) continue
    const halfAt = W / 2 - inset * ((y - top) / H)
    const x = cx - halfAt + d.u * halfAt * 2
    const r = W * 0.012 * d.r * age
    ctx.fillStyle = rgba(mix([230, 240, 250], light, 0.5), 0.55 * age)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    if (d.runs && slide > 0) {
      ctx.strokeStyle = rgba([230, 240, 250], 0.12)
      ctx.lineWidth = r * 0.8
      ctx.beginPath()
      ctx.moveTo(x, y - slide)
      ctx.lineTo(x, y)
      ctx.stroke()
    }
  }
  // fog on the glass
  ctx.fillStyle = `rgba(255,255,255,${0.02 + melt * 0.06})`
  ctx.fillRect(cx - W, top, W * 2, H)
  ctx.restore()

  // rim light on the glass edges
  glassPath()
  const rim = ctx.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0)
  rim.addColorStop(0, rgba(mix([210, 235, 255], light, 0.55), 0.85))
  rim.addColorStop(0.5, rgba(light, 0.12))
  rim.addColorStop(1, rgba(mix([210, 235, 255], light, 0.55), 0.55))
  ctx.strokeStyle = rim
  ctx.lineWidth = Math.max(1.5, W * 0.012)
  ctx.stroke()
  ctx.strokeStyle = rgba([255, 255, 255], 0.35)
  ctx.lineWidth = Math.max(1, W * 0.006)
  ctx.beginPath()
  ctx.ellipse(cx, top, W / 2, W * 0.035, 0, 0, Math.PI * 2)
  ctx.stroke()

  // vignette
  const vig = ctx.createRadialGradient(cx, h / 2, Math.min(w, h) * 0.3, cx, h / 2, Math.max(w, h) * 0.75)
  vig.addColorStop(0, 'rgba(10,10,10,0)')
  vig.addColorStop(1, 'rgba(10,10,10,0.75)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)
}

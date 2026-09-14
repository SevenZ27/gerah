import { interpolateRdBu } from 'd3-scale-chromatic'

/**
 * Diverging blue-red colour for an anomaly. The limit is the same for every city
 * (from the pipeline), so the same shade means the same number of degrees everywhere.
 * RdBu runs red to blue, so it is flipped: cold = blue, hot = red.
 */
export function stripeColor(anomaly: number, limit: number): string {
  const t = Math.max(-1, Math.min(1, anomaly / limit))
  return interpolateRdBu(0.5 - t / 2)
}

/** Relative luminance, used to pick a readable label colour on top of a stripe. */
export function isDark(rgb: string): boolean {
  const m = rgb.match(/\d+/g)
  if (!m) return false
  const [r, g, b] = m.map((v) => Number(v) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.3
}

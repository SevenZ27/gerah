/**
 * One scroll progress value (0..1) drives the year counter, the frame and the stripes.
 * Keeping the mapping in one place is what keeps the three in sync.
 */
export interface IntroState {
  yearIndex: number
  year: number
  frame: number
  stripes: number
}

export function clamp01(p: number): number {
  if (Number.isNaN(p)) return 0
  return Math.min(1, Math.max(0, p))
}

export function introState(progress: number, firstYear: number, lastYear: number, frames: number): IntroState {
  const p = clamp01(progress)
  const nYears = lastYear - firstYear + 1
  const yearIndex = Math.min(nYears - 1, Math.floor(p * nYears))
  return {
    yearIndex,
    year: firstYear + yearIndex,
    frame: Math.round(p * (frames - 1)),
    stripes: yearIndex + 1,
  }
}

/** Order in which frames get fetched: first, every 10th, then the rest. */
export function preloadOrder(frames: number): number[] {
  const seen = new Set<number>()
  const order: number[] = []
  const push = (i: number) => {
    if (i >= 0 && i < frames && !seen.has(i)) {
      seen.add(i)
      order.push(i)
    }
  }
  push(0)
  for (let i = 9; i < frames; i += 10) push(i)
  push(frames - 1)
  for (let i = 0; i < frames; i++) push(i)
  return order
}

/** Closest frame that has already loaded, so a fast scroll never shows an empty canvas. */
export function nearestLoaded(target: number, loaded: ArrayLike<boolean>): number {
  if (loaded[target]) return target
  for (let d = 1; d < loaded.length; d++) {
    if (target - d >= 0 && loaded[target - d]) return target - d
    if (target + d < loaded.length && loaded[target + d]) return target + d
  }
  return -1
}

/** object-fit: cover for drawImage. */
export function coverRect(imgW: number, imgH: number, boxW: number, boxH: number) {
  const scale = Math.max(boxW / imgW, boxH / imgH)
  const w = imgW * scale
  const h = imgH * scale
  return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h }
}

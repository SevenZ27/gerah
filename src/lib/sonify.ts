export const NOTE_SECONDS = 0.28
export const LOW_HZ = 196 // G3
export const HIGH_HZ = 784 // G5, two octaves up

/** Anomaly to pitch on a log scale, so equal steps in degrees sound like equal musical steps. */
export function anomalyToHz(anomaly: number, limit: number): number {
  const t = (Math.max(-limit, Math.min(limit, anomaly)) + limit) / (2 * limit)
  return LOW_HZ * (HIGH_HZ / LOW_HZ) ** t
}

export function totalSeconds(nYears: number): number {
  return nYears * NOTE_SECONDS
}

export interface Player {
  stop: () => void
  context: AudioContext
}

/**
 * Plays one short triangle note per year. onStep fires in sync with each note so the
 * page can show which year is sounding.
 */
export function playSeries(
  anomalies: number[],
  limit: number,
  onStep: (index: number) => void,
  onEnd: () => void,
): Player {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const context = new Ctx()
  const master = context.createGain()
  master.gain.value = 0.18
  master.connect(context.destination)

  const start = context.currentTime + 0.1
  const oscillators: OscillatorNode[] = []
  anomalies.forEach((a, i) => {
    const t = start + i * NOTE_SECONDS
    const osc = context.createOscillator()
    const env = context.createGain()
    osc.type = 'triangle'
    osc.frequency.value = anomalyToHz(a, limit)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(1, t + 0.02)
    env.gain.exponentialRampToValueAtTime(0.001, t + NOTE_SECONDS * 0.95)
    osc.connect(env).connect(master)
    osc.start(t)
    osc.stop(t + NOTE_SECONDS)
    oscillators.push(osc)
  })

  const timers: number[] = []
  anomalies.forEach((_, i) => {
    timers.push(window.setTimeout(() => onStep(i), 100 + i * NOTE_SECONDS * 1000))
  })
  timers.push(window.setTimeout(() => finish(), 100 + anomalies.length * NOTE_SECONDS * 1000 + 50))

  let done = false
  function finish() {
    if (done) return
    done = true
    timers.forEach((id) => window.clearTimeout(id))
    oscillators.forEach((o) => {
      try {
        o.stop()
      } catch {
        // already stopped
      }
    })
    void context.close()
    onEnd()
  }

  return { stop: finish, context }
}

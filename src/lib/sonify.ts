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
  setVolume: (volume: number) => void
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
  volume = 0.5,
): Player {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const context = new Ctx()
  try {
    const master = context.createGain()
    master.gain.value = Math.max(0, Math.min(1, volume)) * 0.36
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

    let done = false
    let frame = 0
    let previous = -1
    function tick() {
      if (done) return
      if (context.state === 'running') {
        const elapsed = context.currentTime - start
        if (elapsed >= anomalies.length * NOTE_SECONDS) { finish(); return }
        const index = Math.floor(elapsed / NOTE_SECONDS)
        if (index >= 0 && index !== previous) { previous = index; onStep(index) }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    function finish() {
      if (done) return
      done = true
      cancelAnimationFrame(frame)
      oscillators.forEach((o) => {
        try {
          o.stop()
        } catch {
          // already stopped
        }
      })
      void context.close().catch(() => {})
      onEnd()
    }

    return {
      stop: finish,
      setVolume: (value) => master.gain.setTargetAtTime(Math.max(0, Math.min(1, value)) * 0.36, context.currentTime, 0.02),
      context,
    }
  } catch (error) {
    void context.close().catch(() => {})
    throw error
  }
}

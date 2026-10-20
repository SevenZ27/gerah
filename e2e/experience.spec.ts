import { expect, test } from '@playwright/test'

test('navigation, shared chart year and ranking preserve exploration', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Jelajahi Gerah' })
  await nav.getByRole('link', { name: 'Grafik', exact: true }).click()
  await page.getByRole('slider', { name: 'Tahun grafik' }).fill('1995')
  await expect(page.getByTestId('stripes')).toHaveAttribute('aria-valuenow', '1995')
  if (info.project.name === 'mobile') {
    const stripes = page.getByTestId('stripes')
    await stripes.tap({ position: { x: 20, y: 40 } })
    await expect(stripes).not.toHaveAttribute('aria-valuenow', '1995')
    await page.getByRole('slider', { name: 'Tahun grafik' }).fill('1995')
  }
  await nav.getByRole('link', { name: 'Bandingkan' }).click()
  await page.getByTestId('ranking').getByRole('button', { name: /Medan,/ }).click()
  await expect(page.getByTestId('personal')).toContainText('Medan')
  await nav.getByRole('link', { name: 'Grafik', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Tahun grafik' })).toHaveValue('1995')
  await expect(page.locator('#garis-title')).toContainText('Medan')
  await page.getByRole('button', { name: /Terpanas/ }).click()
  await expect(page.getByRole('slider', { name: 'Tahun grafik' })).not.toHaveValue('1995')
  await page.locator('#garis').screenshot({ path: `docs/screenshots/${info.project.name}-stage3-chart.png` })
  await nav.getByRole('link', { name: 'Hari panas' }).click()
  await page.getByText('Lihat semua angka per tahun (tabel)').click()
  await expect(page.getByTestId('year-table').locator('tbody tr')).toHaveCount(45)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  // Check a narrow phone and intermediate tablet layout without a second browser pass.
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('real audio supports mute, pause, seek, completion and city cleanup', async ({ page }, info) => {
  await page.addInitScript(() => {
    const Original = window.AudioContext
    const probe = window as unknown as { audioContexts: AudioContext[]; audioAnalyser: AnalyserNode }
    probe.audioContexts = []
    window.AudioContext = class extends Original {
      private firstGain = true
      constructor() { super(); probe.audioContexts.push(this) }
      createGain() {
        const gain = super.createGain()
        if (this.firstGain) {
          this.firstGain = false
          probe.audioAnalyser = this.createAnalyser()
          gain.connect(probe.audioAnalyser)
        }
        return gain
      }
    }
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('navigation').getByRole('link', { name: 'Dengar', exact: true }).click()
  const state = () => page.evaluate(() => (window as unknown as { audioContexts: AudioContext[] }).audioContexts.at(-1)?.state)
  const amplitude = () => page.evaluate(() => {
    const analyser = (window as unknown as { audioAnalyser: AnalyserNode }).audioAnalyser
    const samples = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(samples)
    return Math.max(...samples.map(Math.abs))
  })
  await page.getByRole('slider', { name: 'Volume audio' }).fill('0')
  await page.getByTestId('play').click()
  await expect.poll(state).toBe('running')
  expect(await amplitude()).toBe(0)
  await page.getByRole('slider', { name: 'Volume audio' }).fill('80')
  await expect.poll(amplitude).toBeGreaterThan(0.01)
  await page.getByTestId('pause').click()
  await expect.poll(state).toBe('suspended')
  const frozen = await page.getByTestId('listen-caption').innerText()
  await page.waitForTimeout(500)
  expect(await page.getByTestId('listen-caption').innerText()).toBe(frozen)
  await page.getByTestId('pause').click()
  await expect.poll(state).toBe('running')
  await page.getByRole('slider', { name: 'Tahun audio' }).fill('43')
  await expect.poll(state).toBe('closed')
  await expect(page.getByTestId('listen-caption')).toContainText('2024')
  await page.getByTestId('play').click()
  await expect(page.getByTestId('listen-caption')).toContainText('Selesai.')
  await expect.poll(state).toBe('closed')
  await page.getByTestId('play').click()
  await expect(page.getByTestId('listen-caption')).toContainText('1981')
  await page.getByTestId('pause').click()
  await page.locator('#dengar').screenshot({ path: `docs/screenshots/${info.project.name}-stage3-audio.png` })
  await page.getByTestId('city-select').selectOption('bandung')
  await expect.poll(state).toBe('closed')
  await expect(page.locator('#dengar-title')).toContainText('Bandung')
  await expect(page.getByTestId('listen-caption')).toContainText('Tekan Putar')
})

import { expect, test } from '@playwright/test'

test('slow city data never borrows previous city figures', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>((r) => { release = r })
  await page.route('**/series/bandung.json', async (route) => { await gate; await route.continue() })
  await page.goto('/')
  await expect(page.getByTestId('personal')).toContainText('Jakarta')
  await page.getByRole('combobox').selectOption('bandung')
  await expect(page.getByTestId('personal')).not.toContainText('29,7')
  await expect(page.getByRole('status')).toContainText('Memuat data Bandung')
  release()
  await expect(page.getByTestId('personal')).toContainText('25,7')
})

test('obsolete request error cannot replace the active city', async ({ page }) => {
  let reject!: () => void
  const gate = new Promise<void>((r) => { reject = r })
  await page.route('**/series/palu.json', async (route) => { await gate; await route.abort() })
  await page.goto('/')
  await expect(page.getByTestId('personal')).toContainText('Jakarta')
  await page.getByRole('combobox').selectOption('palu')
  await page.getByRole('combobox').selectOption('jakarta')
  reject()
  await page.waitForTimeout(300)
  await expect(page.getByTestId('personal')).toContainText('Jakarta')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('city failure offers retry and succeeds without reload', async ({ page }) => {
  let fail = true
  await page.route('**/series/bandung.json', (route) => fail ? route.abort() : route.continue())
  await page.goto('/')
  await expect(page.getByTestId('personal')).toContainText('Jakarta')
  await page.getByRole('combobox').selectOption('bandung')
  await expect(page.getByRole('alert')).toContainText('Bandung')
  fail = false
  await page.getByRole('button', { name: 'Coba lagi untuk Bandung' }).click()
  await expect(page.getByTestId('personal')).toContainText('25,7')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('audio initialization failure can be retried', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('play')).toBeEnabled()
  await page.evaluate(() => {
    const Original = window.AudioContext
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: class {
      constructor() {
        Object.defineProperty(window, 'AudioContext', { configurable: true, value: Original })
        throw new Error('simulated audio failure')
      }
    } })
  })
  await page.getByTestId('play').click()
  await expect(page.getByRole('alert')).toContainText('Audio belum bisa diputar')
  await expect(page.getByTestId('play')).toBeEnabled()
  await page.getByTestId('play').click()
  await expect(page.getByTestId('stop')).toBeEnabled()
  await page.getByTestId('stop').click()
  await expect(page.getByTestId('play')).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('initial data failure recovers and invalid city JSON is rejected', async ({ page }) => {
  let fail = true
  await page.route('**/data/cities.json', (route) => fail ? route.abort() : route.continue())
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Data belum bisa dimuat')
  fail = false
  await page.getByRole('button', { name: 'Coba lagi', exact: true }).click()
  await expect(page.getByTestId('personal')).toContainText('Jakarta')
  await page.route('**/series/bandung.json', (route) => route.fulfill({ json: { slug: 'jakarta' } }))
  await page.getByRole('combobox').selectOption('bandung')
  await expect(page.getByRole('alert')).toContainText('Data Bandung belum bisa dimuat')
  await expect(page.getByTestId('personal')).not.toContainText('29,7')
})

test('rejected audio resume closes context and unlocks playback', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('play')).toBeEnabled()
  await page.evaluate(() => {
    const original = AudioContext.prototype.resume
    AudioContext.prototype.resume = function () {
      AudioContext.prototype.resume = original
      return Promise.reject(new Error('simulated resume rejection'))
    }
  })
  await page.getByTestId('play').click()
  await expect(page.getByRole('alert')).toContainText('Audio belum bisa diputar')
  await expect(page.getByTestId('play')).toBeEnabled()
  await expect(page.getByTestId('stop')).toBeDisabled()
})

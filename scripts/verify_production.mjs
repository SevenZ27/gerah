import { chromium } from '@playwright/test'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

const origin = 'https://feeding-avxo.vercel.app'
const out = new URL('../docs/release/', import.meta.url)
await mkdir(out, { recursive: true })
const expected = JSON.parse(await readFile(new URL('../public/data/build-manifest.json', import.meta.url), 'utf8'))
const response = await fetch(`${origin}/data/build-manifest.json`)
assert.equal(response.status, 200)
assert.deepEqual(await response.json(), expected)
const entries = Object.entries(expected.files)
for (let start = 0; start < entries.length; start += 6) {
  await Promise.all(entries.slice(start, start + 6).map(async ([file, hash]) => {
    const r = await fetch(`${origin}/data/${file}`)
    assert.equal(r.status, 200, file)
    assert.equal(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'), hash, file)
  }))
}
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
const checks = []
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile ? { width: 375, height: 812 } : { width: 1440, height: 900 },
      isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(origin, { waitUntil: 'networkidle' })
    await page.getByTestId('city-select').selectOption('bandung')
    await page.locator('#garis-title').filter({ hasText: 'Bandung' }).waitFor()
    await page.getByRole('slider', { name: 'Tahun grafik' }).fill('2000')
    assert.equal(await page.getByTestId('stripes').getAttribute('aria-valuenow'), '2000')
    await page.getByRole('navigation').getByRole('link', { name: 'Dengar', exact: true }).click()
    await page.getByTestId('play').click()
    await page.getByTestId('pause').click()
    await page.getByRole('button', { name: 'Lanjutkan', exact: true }).waitFor()
    await page.locator('#dengar').screenshot({ path: fileURLToPath(new URL(`${mobile ? 'mobile' : 'desktop'}.png`, out)) })
    await page.getByTestId('stop').click()
    assert.equal(await page.getByTestId('stop').isDisabled(), true)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    assert.deepEqual(errors, [])
    checks.push({ device: mobile ? 'mobile-emulation' : 'desktop', city: 'bandung', selectedYear: 2000, navigation: true, audioPauseStop: true, pageErrors: errors, noHorizontalOverflow: true })
    await context.close()
  }
} finally { await browser.close() }
const report = { origin, checkedAt: new Date().toISOString(), deploymentId: 'dpl_ye9vFQ9Ws83xBCqDLUYsKNib2DSk', manifestMatches: true, matchingDataExports: entries.length, checks }
await writeFile(new URL('production-verification.json', out), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))

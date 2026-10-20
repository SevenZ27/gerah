import { expect, test, type Page } from '@playwright/test'

const SHOTS = 'docs/screenshots'

function watch(page: Page) {
  const problems: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`)
  })
  page.on('request', (r) => {
    // Optional local-environment annotation, never a general external-request allowlist.
    const url = new URL(r.url())
    if (process.env.PW_ALLOW_ANTIVIRUS_INJECTION === '1' &&
        url.hostname === 'gc.kis.v2.scr.kaspersky-labs.com' &&
        /^\/[A-F0-9-]+\/main\.js$/.test(url.pathname)) {
      test.info().annotations.push({ type: 'environment', description: 'Kaspersky-injected request excluded from app network assertion' })
      return
    }
    if (!r.url().startsWith('http://localhost:4172') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) {
      problems.push(`external request ${r.url()}`)
    }
  })
  return problems
}

async function introAt(page: Page, p: number) {
  const pin = await page.evaluate(() => window.innerHeight * 4)
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(p * pin))
  // scrub is 0.5s and Lenis eases on top, give it time to settle
  await page.waitForTimeout(1600)
  return page.getByTestId('intro').evaluate((el) => {
    const d = (el as HTMLElement).dataset
    const on = el.querySelectorAll('.stripe-cell[data-on="true"]').length
    const shown = el.querySelector('.tnum.block')?.textContent
    return { progress: Number(d.progress), year: Number(d.year), frame: Number(d.frame), stripes: Number(d.stripes), on, shown }
  })
}

test('scroll keeps year, frame and stripes in sync', async ({ page }, info) => {
  const problems = watch(page)
  await page.goto('/')
  await expect(page.getByTestId('intro')).toBeVisible()
  const tag = info.project.name

  for (const [p, name] of [
    [0, '0'],
    [0.5, '50'],
    [1, '100'],
  ] as const) {
    const s = await introAt(page, p)
    const expectedYear = 1981 + Math.min(44, Math.floor(s.progress * 45))
    expect(s.year).toBe(expectedYear)
    expect(s.stripes).toBe(s.year - 1981 + 1)
    expect(s.on).toBe(s.stripes)
    expect(s.frame).toBe(Math.round(s.progress * 95))
    expect(s.shown).toBe(String(s.year))
    expect(Math.abs(s.progress - p)).toBeLessThan(0.03)
    await page.screenshot({ path: `${SHOTS}/${tag}-intro-${name}.png` })
  }
  const end = await introAt(page, 1)
  expect(end.year).toBe(2025)
  expect(end.stripes).toBe(45)

  // no frames exist yet, so no frame request should be made
  expect(problems).toEqual([])
})

test('city and birth year change the numbers', async ({ page }, info) => {
  const problems = watch(page)
  await page.goto('/')
  const personal = page.getByTestId('personal')
  await page.locator('#kota').scrollIntoViewIfNeeded()
  await expect(personal).toContainText('Jakarta')
  const jakarta2005 = await personal.innerText()
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-kota.png` })

  await page.getByTestId('birth-year').fill('1990')
  await expect(personal).toContainText('1985-1994')
  const jakarta1990 = await personal.innerText()
  expect(jakarta1990).not.toEqual(jakarta2005)

  await page.getByTestId('city-select').selectOption('medan')
  await expect(personal).toContainText('Medan')
  const medan = await personal.innerText()
  expect(medan).not.toEqual(jakarta1990)
  await expect(page.locator('#garis-title')).toContainText('Medan')

  // keyboard on the stripes chart
  const stripes = page.getByTestId('stripes')
  await stripes.focus()
  await page.keyboard.press('Home')
  await expect(stripes).toHaveAttribute('aria-valuenow', '1981')
  await page.keyboard.press('ArrowRight')
  await expect(stripes).toHaveAttribute('aria-valuenow', '1982')
  await page.locator('#garis').screenshot({ path: `${SHOTS}/${info.project.name}-stripes.png` })

  // ranking click switches city
  await page.getByTestId('ranking').getByRole('button', { name: /Palu/ }).click()
  await expect(personal).toContainText('Palu')
  await expect(page.getByTestId('step-warning')).toBeVisible()

  await page.locator('#hari-panas').screenshot({ path: `${SHOTS}/${info.project.name}-hari-panas.png` })
  await page.locator('#ranking').screenshot({ path: `${SHOTS}/${info.project.name}-ranking.png` })
  expect(problems).toEqual([])
})

test('sonification plays, follows with text and stops', async ({ page }, info) => {
  const problems = watch(page)
  await page.addInitScript(() => {
    const Orig = window.AudioContext
    window.AudioContext = class extends Orig {
      constructor(opts?: AudioContextOptions) {
        super(opts)
        ;(window as unknown as { __ctx: AudioContext }).__ctx = this
      }
    }
  })
  await page.goto('/')
  await page.locator('#dengar').scrollIntoViewIfNeeded()
  const caption = page.getByTestId('listen-caption')
  await page.getByTestId('play').click()
  await expect(caption).toContainText('1981')
  await page.waitForTimeout(1500)
  await expect(caption).not.toContainText('1981:')
  const state = await page.evaluate(() => (window as unknown as { __ctx?: AudioContext }).__ctx?.state)
  await page.locator('#dengar').screenshot({ path: `${SHOTS}/${info.project.name}-dengar.png` })
  await page.getByTestId('stop').click()
  await expect(page.getByTestId('stop')).toBeDisabled()
  const frozen = await caption.innerText()
  await page.waitForTimeout(800)
  expect(await caption.innerText()).toBe(frozen)
  expect(state).toBe('running')
  expect(await page.evaluate(() => (window as unknown as { __ctx: AudioContext }).__ctx.state)).toBe('closed')
  expect(problems).toEqual([])
})

test('reduced motion shows still images instead of the pinned intro', async ({ page }, info) => {
  const problems = watch(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByTestId('intro-still')).toBeVisible()
  await expect(page.getByTestId('intro')).toHaveCount(0)
  await expect(page.getByTestId('intro-still').getByRole('img')).toHaveCount(3)
  await expect(page.locator('.pin-spacer')).toHaveCount(0)
  await page.screenshot({ path: `${SHOTS}/${info.project.name}-reduced.png`, fullPage: false })
  await page.locator('#metode').screenshot({ path: `${SHOTS}/${info.project.name}-metode.png` })
  expect(problems).toEqual([])
})

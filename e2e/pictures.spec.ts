import { readFileSync } from 'node:fs'
import { demo, expect, test } from './app'

const source = readFileSync('src/lib/objects.ts', 'utf8')
const shots = [...source.matchAll(/^ {2}(\w+): \{ floor: ([\d.]+), top: ([\d.]+), cast: '(white|ink)', real: '(white|ink)'/gm)].map(([, name, floor, top, cast, real]) => ({ name, floor: +floor, top: +top, cast, real }))
const file = (name: string) => `data:image/webp;base64,${readFileSync(`src/assets/objects/${name}.webp`).toString('base64')}`

/** Names and amounts are printed on the pictures, so their contrast is measured on the pictures, not on a colour in the stylesheet. */
test('text above every object reaches 4.5 to 1 on the picture itself', async ({ page }) => {
  expect(shots).toHaveLength(15)
  const jobs = shots.flatMap((s) => (['cast', 'real'] as const).map((k) => ({ label: `${s.name}, ${k}`, src: file(`${s.name}-${k}`), ink: s[k] })))
  const found = await page.evaluate((jobs) => Promise.all(jobs.map(async ({ label, src, ink }) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const [w, h] = [240, 300]
    const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d')!
    ctx.drawImage(img, 0, 0, w, h)
    const { data } = ctx.getImageData(w * 0.04, h * 0.04, w * 0.7, h * 0.24)
    const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
    const text = ink === 'white' ? 1 : 0.2126 * lin(8) + 0.7152 * lin(15) + 0.0722 * lin(28)
    const ratios = []
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * lin(data[i]) + 0.7152 * lin(data[i + 1]) + 0.0722 * lin(data[i + 2])
      ratios.push((Math.max(y, text) + 0.05) / (Math.min(y, text) + 0.05))
    }
    // The second percentile: nearly the worst spot, without letting one grain of noise decide.
    return [label, ratios.sort((a, b) => a - b)[Math.floor(ratios.length * 0.02)]] as const
  })), jobs)
  for (const [label, ratio] of found) expect.soft(ratio, label).toBeGreaterThanOrEqual(4.5)
})

test('a picture is filled exactly as far as the pocket is', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/tour')
  const slider = page.getByRole('slider', { name: 'PS5, percent saved' })
  const { floor, top } = shots.find((s) => s.name === 'console')!
  for (const p of [0, 10, 50, 85, 100]) {
    await slider.fill(String(p))
    await expect(slider).toHaveAttribute('aria-valuetext', `${p}%, ₹${(p * 500).toLocaleString('en-IN')} of ₹50,000`)
    await page.waitForTimeout(80)
    const [uncovered, tag] = await slider.evaluate((el) => {
      const card = el.parentElement!, stage = card.querySelector('.picture-stage')!.getBoundingClientRect()
      const cut = getComputedStyle(card.querySelector('.picture-real')!).clipPath.match(/inset\(([\d.]+)%/)
      const mark = card.querySelector('.at-mark')!.getBoundingClientRect()
      return [1 - Number(cut?.[1] ?? 0) / 100, (stage.bottom - (mark.top + mark.height / 2)) / stage.height]
    })
    const level = floor + (top - floor) * (p / 100)
    expect.soft(uncovered, `${p}%: uncovered`).toBeCloseTo(p === 0 ? 0 : p === 100 ? 1 : level, 2)
    expect.soft(tag, `${p}%: tag`).toBeCloseTo(level, 1)
  }
})

test('dragging inside a pocket moves the level to the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 850 })
  await page.goto('/tour')
  const slider = page.getByRole('slider', { name: 'Laptop, percent saved' })
  const box = (await slider.boundingBox())!
  const at = (share: number) => [box.x + box.width / 2, box.y + box.height * (1 - share)] as const
  await page.mouse.move(...at(0.2))
  await page.mouse.down()
  await page.mouse.move(...at(0.8), { steps: 5 })
  await page.mouse.up()
  expect(Math.abs(Number(await slider.inputValue()) - 80)).toBeLessThanOrEqual(2)
})

test('every cover you can choose shows its picture', async ({ page }) => {
  await demo(page)
  const goal = await page.getByRole('link', { name: /^Goa Trip/ }).getAttribute('href')
  await page.goto(`${goal}/edit`)
  const covers = page.getByRole('group', { name: 'Cover' }).getByRole('button').filter({ has: page.locator('img') })
  await expect(covers.first()).toBeVisible()
  expect(await covers.count()).toBeGreaterThanOrEqual(9)
  await expect.poll(() => covers.evaluateAll((all) => all.filter((b) => [...b.querySelectorAll('img')].some((i) => !i.complete || !i.naturalWidth)).map((b) => b.getAttribute('aria-label')))).toEqual([])
})

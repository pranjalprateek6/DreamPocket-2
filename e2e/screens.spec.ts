import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { admin, demo, expect, test } from './app'

const customer = ['/home', '/pockets', '/pockets/new', '/pay', '/pay?merchant=Gaming%20Store', '/history', '/profile', '/rewards', '/coins', '/deals', '/cashback', '/challenges', '/plus', '/insights', '/notifications', '/help', '/about']
const staff = ['/admin', '/admin/users', '/admin/pockets', '/admin/transactions', '/admin/offers', '/admin/rewards', '/admin/coins', '/admin/challenges', '/admin/plans']
const sizes = { phone: [360, 740], tablet: [820, 1180], desktop: [1366, 850] } as const
const shots = process.env.E2E_SHOTS

/** Every screen must fit its viewport, keep its icons and button labels unsquashed, pass WCAG A and AA checks, and log no errors. */
async function check(page: Page, path: string, label: string) {
  // Moves inside the app, so the database starts once per test instead of once per screen.
  await page.evaluate((p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')) }, path)
  await expect(page).toHaveURL(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('status', { name: 'Opening DreamPocket' }).waitFor({ state: 'detached' })
  await page.waitForTimeout(350)
  if (shots) await page.screenshot({ path: `${shots}/${label}${path.replace(/[/?=%]+/g, '-')}.png`, fullPage: true })
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect.soft(wide, `${path} overflows sideways`).toBeLessThanOrEqual(0)
  const squashed = await page.evaluate(() => [
    ...[...document.querySelectorAll('svg.lucide')].filter((s) => { const r = s.getBoundingClientRect(); return r.height > 0 && r.width < r.height - 1 }),
    // The highlight behind a list row is drawn wider than the row on purpose, so this measures the words and pictures you can see in the button.
    ...[...document.querySelectorAll('button')].filter((b) => {
      const edge = b.getBoundingClientRect().right + 1, r = document.createRange()
      const words = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
      while (words.nextNode()) if (!words.currentNode.parentElement!.closest('.sr-only, .truncate')) { r.selectNodeContents(words.currentNode); if (r.getBoundingClientRect().right > edge) return true }
      return [...b.querySelectorAll('svg, img:not(.picture-layer)')].some((i) => i.getBoundingClientRect().right > edge)
    }),
  ].map((el) => (el.closest('button, a') ?? el).textContent || el.getAttribute('class')))
  expect.soft(squashed, `${path} squashed icons or labels`).toEqual([])
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect.soft(violations.flatMap((v) => v.nodes.slice(0, 4).map((n) => `${v.id}: ${n.html.slice(0, 140)} ${n.any[0]?.message ?? ''}`)), `${path} accessibility`).toEqual([])
}

for (const [name, [width, height]] of Object.entries(sizes)) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } })
    test('signed out', async ({ page }) => { await page.goto('/'); for (const p of ['/welcome', '/tour', '/login', '/signup', '/admin/login']) await check(page, p, name) })
    for (const half of [0, 1]) {
      test(`customer screens ${half + 1}`, async ({ page }) => {
        await demo(page)
        const goal = await page.getByRole('link', { name: /^Goa Trip/ }).getAttribute('href')
        const deal = await page.getByRole('link', { name: /Gaming Store/ }).first().getAttribute('href')
        for (const p of [...customer, goal!, `${goal}/edit`, deal!].filter((_, i) => i % 2 === half)) await check(page, p, name)
      })
    }
    for (const half of [0, 1]) test(`admin screens ${half + 1}`, async ({ page }) => { await admin(page); for (const p of staff.filter((_, i) => i % 2 === half)) await check(page, p, name) })
  })
}
for (const theme of ['Daylight', 'Black']) {
  test(`${theme} theme`, async ({ page }) => {
    await demo(page)
    await page.goto('/profile')
    await page.getByRole('button', { name: theme }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase())
    for (const p of ['/home', '/pay?merchant=Gaming%20Store', '/rewards', '/plus', '/history', '/challenges']) await check(page, p, theme.toLowerCase())
  })
}

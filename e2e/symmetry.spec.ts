import type { Page } from '@playwright/test'
import { admin, demo, expect, test } from './app'

const pages = ['/home', '/pockets', '/pay', '/pay?merchant=Gaming%20Store', '/history', '/profile', '/rewards', '/coins', '/deals', '/challenges', '/plus', '/insights', '/notifications', '/help']
const sizes = { phone: [390, 844], laptop: [1024, 768], desktop: [1366, 850] } as const

/** Measures what the eye reads as crooked: off-centre icons, uneven margins, and neighbours that should match and do not. */
const measure = () => {
  const out: string[] = []
  const box = (e: Element) => e.getBoundingClientRect()
  const name = (e: Element) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('class') || e.tagName).trim().slice(0, 50)
  const seen = (e: Element) => { const r = box(e); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
  const off = (a: number, b: number, by: number) => Math.abs(a - b) > by

  // Icons sit in the middle of their buttons and tiles.
  for (const el of document.querySelectorAll('button, a, [data-tile]')) {
    const kids = [...el.children].filter((k) => seen(k) && getComputedStyle(k).position !== 'absolute')
    const words = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
    if (!seen(el) || words || kids.length !== 1 || !(kids[0] instanceof SVGElement)) continue
    const [a, b] = [box(el), box(kids[0])]
    if (off(a.x + a.width / 2, b.x + b.width / 2, 0.75) || off(a.y + a.height / 2, b.y + b.height / 2, 0.75)) out.push(`off-centre icon: ${name(el)}`)
    // Only icons have to be square. The logo is not.
    if (kids[0].getAttribute('viewBox') === '0 0 24 24' && off(b.width, b.height, 0.5)) out.push(`squashed icon: ${name(el)}`)
  }
  // Round things are round.
  for (const el of document.querySelectorAll('main .rounded-full.grid')) {
    const r = box(el)
    if (seen(el) && !el.textContent?.trim() && off(r.width, r.height, 0.5)) out.push(`not a circle: ${name(el)} ${r.width}x${r.height}`)
  }
  // The page has the same margin left and right.
  const main = document.querySelector('main')!
  const [m, inner] = [box(main), box(main.firstElementChild!)]
  if (off(inner.left - m.left, m.right - inner.right, 0.5)) out.push(`page margins ${inner.left - m.left} and ${m.right - inner.right}`)
  // Neighbours in an even grid share one width, and one height along each row.
  for (const grid of document.querySelectorAll('main .grid, nav ul')) {
    if (getComputedStyle(grid).display !== 'grid') continue // a plain row at this screen size
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').map(parseFloat)
    if (columns.length < 2 || Math.max(...columns) - Math.min(...columns) > 1) continue
    const cells = [...grid.children].filter((c) => seen(c) && getComputedStyle(c).gridColumnEnd !== 'span 2')
    for (const c of cells) {
      const row = cells.filter((x) => Math.abs(box(x).top - box(c).top) < 4)
      if (off(box(c).width, box(cells[0]).width, 1)) out.push(`uneven width: ${name(c)} ${box(c).width} beside ${box(cells[0]).width}`)
      if (off(box(c).height, box(row[0]).height, 1)) out.push(`uneven height: ${name(c)} ${box(c).height} beside ${box(row[0]).height}`)
    }
  }
  // Cards side by side start their second line at the same height, whether or not one of them carries a badge.
  const second = [...document.querySelectorAll('main h3')].filter((h) => seen(h) && h.parentElement!.nextElementSibling)
    .map((h) => ({ h, title: box(h), next: box(h.parentElement!.nextElementSibling!).top }))
  for (const a of second) for (const b of second) {
    if (Math.abs(a.title.top - b.title.top) < 1 && a.title.height === b.title.height && a.h.parentElement!.className === b.h.parentElement!.className && off(a.next, b.next, 1)) out.push(`text out of line: ${name(a.h)} beside ${name(b.h)}`)
  }
  // Cards have the same padding left and right.
  for (const card of document.querySelectorAll('main .panel')) {
    const s = getComputedStyle(card)
    if (s.paddingLeft !== s.paddingRight) out.push(`uneven padding: ${name(card)}`)
  }
  // A pocket is the same on both sides.
  for (const el of document.querySelectorAll('[class*="pocket"]')) {
    const s = getComputedStyle(el)
    if (s.borderTopLeftRadius !== s.borderTopRightRadius || s.borderBottomLeftRadius !== s.borderBottomRightRadius) out.push(`lopsided pocket: ${name(el)}`)
  }
  return [...new Set(out)]
}

async function check(page: Page, path: string) {
  await page.evaluate((p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')) }, path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForTimeout(350)
  expect.soft(await page.evaluate(measure), path).toEqual([])
}

for (const [size, [width, height]] of Object.entries(sizes)) {
  test.describe(size, () => {
    test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } })
    test('customer screens are even', async ({ page }) => {
      await demo(page)
      const goal = await page.getByRole('link', { name: /^Goa Trip/ }).getAttribute('href')
      for (const p of [...pages, goal!, `${goal}/edit`]) await check(page, p)
    })
    test('admin screens are even', async ({ page }) => { await admin(page); for (const p of ['/admin', '/admin/users', '/admin/coins', '/admin/plans']) await check(page, p) })
  })
}

test('the logo lines up with the text below it at in-between widths', async ({ page }) => {
  for (const width of [390, 534, 700]) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of ['/welcome', '/login', '/signup']) {
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      const [logo, title] = await page.evaluate(() => [document.querySelector('#root svg')!, document.querySelector('h1, h2')!].map((e) => e.getBoundingClientRect().left))
      expect.soft(Math.abs(logo - title), `${path} at ${width}px`).toBeLessThanOrEqual(2)
    }
  }
})

test('the measurements notice a crooked icon, an uneven margin and mismatched cards', async ({ page }) => {
  await demo(page)
  expect(await page.evaluate(measure)).toEqual([])
  await page.addStyleTag({ content: `
    a[aria-label^="Notifications"] svg { translate: 2px 0 }
    main > :first-child { margin-left: 3px }
    nav ul > :nth-child(2) { width: 60% }` })
  const found = (await page.evaluate(measure)).join('\n')
  expect(found).toContain('off-centre icon')
  expect(found).toContain('page margins')
  expect(found).toContain('uneven width')
})

// Takes the full-page pictures used in README.md. Start the app first, then:
// node tools/screenshots.mjs [address, http://localhost:5173 by default]
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const app = process.argv[2] ?? 'http://localhost:5173'
const out = 'docs/screenshots'
mkdirSync(out, { recursive: true })
const adminPassword = readFileSync('supabase/local/seed.sql', 'utf8').match(/admin@dreampocket\.test\s+(\S+)/)[1]
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } }

const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge' })

async function session(size, work) {
  const context = await browser.newContext({ viewport: sizes[size], deviceScaleFactor: size === 'phone' ? 2 : 1.5, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)
  /** Moves inside the app, so the database starts once per session instead of once per page. */
  const go = async (path) => {
    await page.evaluate((p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')) }, path)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.waitForTimeout(500)
  }
  /** The whole page in one picture. The window grows to fit it, so bars fixed to the window stay at its edges. */
  const shoot = async (name, { grow = true } = {}) => {
    await page.mouse.move(0, 0)
    if (grow) {
      for (let i = 0; i < 2; i++) {
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        await page.setViewportSize({ width: sizes[size].width, height: Math.max(sizes[size].height, height) })
        await page.waitForTimeout(150)
      }
    }
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)) }
      scrollTo(0, 0)
      // A picture that is out of sight may never load, so do not wait for it forever.
      await Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 2000))])
    })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86, fullPage: true })
    await page.setViewportSize(sizes[size])
  }
  const link = (name) => page.getByRole('link', { name }).first().getAttribute('href')
  await work({ page, go, shoot, link })
  await context.close()
}
const demo = async (page) => {
  await page.goto(`${app}/tour`)
  await page.getByRole('button', { name: 'Explore Demo' }).click()
  await page.getByRole('region', { name: 'Wallet' }).waitFor()
}
const pay = async ({ page, go }) => {
  await go('/pay?merchant=Gaming%20Store')
  await page.getByLabel('Amount').fill('2000')
  await page.getByRole('radio', { name: /PS5/ }).check({ force: true })
}

await Promise.all([
  session('desktop', async ({ page, shoot, go }) => {
    await page.goto(`${app}/tour`)
    await page.getByRole('button', { name: 'Explore Demo' }).waitFor()
    await shoot('website', { grow: false })
    for (const [name, path] of [['login', '/login'], ['signup', '/signup'], ['admin-login', '/admin/login']]) { await go(path); await shoot(name) }
  }),
  session('desktop', async (s) => {
    await demo(s.page)
    const [goal, deal] = [await s.link(/^Goa Trip/), await s.link(/Gaming Store/)]
    for (const [name, path] of [
      ['home', '/home'], ['pockets', '/pockets'], ['pocket', goal], ['pocket-edit', `${goal}/edit`], ['pocket-limit', '/pockets/new'], ['pay', '/pay'], ['history', '/history'],
      ['rewards', '/rewards'], ['dreamcoins', '/coins'], ['deals', '/deals'], ['deal', deal], ['cashback', '/cashback'], ['challenges', '/challenges'],
      ['plus', '/plus'], ['profile', '/profile'], ['notifications', '/notifications'], ['help', '/help'], ['about', '/about'],
    ]) { await s.go(path); await s.shoot(name) }
    await s.go('/home')
    for (const theme of ['daylight', 'black']) { await s.page.evaluate((t) => { document.documentElement.dataset.theme = t }, theme); await s.shoot(`home-${theme}`) }
  }),
  session('desktop', async (s) => {
    await demo(s.page)
    await pay(s)
    await s.shoot('pay-summary')
    await s.page.getByRole('button', { name: 'Confirm & Pay' }).click()
    await s.page.getByRole('button', { name: 'Pay ₹2,000' }).waitFor()
    await s.page.waitForTimeout(500)
    await s.page.screenshot({ path: `${out}/pay-confirm.jpg`, type: 'jpeg', quality: 86 })
    await s.page.getByRole('button', { name: 'Pay ₹2,000' }).click()
    await s.page.getByText('Payment successful').waitFor()
    await s.shoot('pay-success')
  }),
  session('desktop', async (s) => {
    await demo(s.page)
    await s.go('/plus')
    await s.page.getByRole('button', { name: 'Upgrade' }).click()
    await s.page.getByRole('dialog').getByRole('button', { name: /^Start Plus/ }).click()
    await s.page.getByRole('button', { name: 'Cancel subscription' }).waitFor()
    for (const [name, path] of [['insights', '/insights'], ['pocket-new', '/pockets/new']]) { await s.go(path); await s.shoot(name) }
  }),
  session('desktop', async (s) => {
    await s.page.goto(`${app}/admin/login`)
    await s.page.getByLabel('Email').fill('admin@dreampocket.test')
    await s.page.getByLabel('Password', { exact: true }).fill(adminPassword)
    await s.page.getByRole('button', { name: 'Log in' }).click()
    await s.page.getByRole('heading', { name: 'Overview' }).waitFor()
    for (const name of ['', 'users', 'pockets', 'transactions', 'offers', 'rewards', 'coins', 'challenges', 'plans']) { await s.go(name ? `/admin/${name}` : '/admin'); await s.shoot(`admin-${name || 'overview'}`) }
  }),
  session('phone', async (s) => {
    await s.page.goto(`${app}/welcome`)
    await s.page.getByRole('button', { name: 'Explore Demo' }).waitFor()
    await s.shoot('phone-welcome', { grow: false })
    await demo(s.page)
    const goal = await s.link(/^Goa Trip/)
    for (const [name, path] of [['home', '/home'], ['pockets', '/pockets'], ['pocket', goal], ['rewards', '/rewards'], ['history', '/history'], ['profile', '/profile']]) { await s.go(path); await s.shoot(`phone-${name}`) }
    await pay(s)
    await s.shoot('phone-pay')
  }),
])
await browser.close()

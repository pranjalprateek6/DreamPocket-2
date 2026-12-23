import { readFileSync } from 'node:fs'
import { expect, test as base, type Page } from '@playwright/test'

/** Accounts created by the local seed. Read from there so the passwords live in one place. */
const seed = readFileSync('supabase/local/seed.sql', 'utf8')
export const account = (email: string) => ({ email, password: seed.match(new RegExp(`${email.replaceAll('.', '\\.')}\\s+(\\S+)`))![1] })

export const test = base.extend<{ problems: string[] }>({
  // Any uncaught error or console error fails the test it happened in. P0001 is the database refusing something
  // against the rules, such as a payment over the balance; PGlite logs those too, and the tests assert on them.
  problems: [async ({ page }, use) => {
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/pg:\{.*("code":"P0001"|users_email_key)/.test(m.text())) problems.push(m.text()) })
    await use(problems)
    expect(problems).toEqual([])
  }, { auto: true }],
})
export { expect }

export async function demo(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Explore Demo' }).click()
  await expect(page.getByRole('heading', { name: /^Good (morning|afternoon|evening), Aarav$/ })).toBeVisible()
}
export async function signUp(page: Page, name = 'Meera Pillai') {
  await page.goto('/signup')
  await page.getByLabel('Full name').fill(name)
  await page.getByLabel('Email').fill('meera@example.com')
  await page.getByLabel('Password', { exact: true }).fill('pocket2026')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: /Meera$/ })).toBeVisible()
}
export async function admin(page: Page) {
  const a = account('admin@dreampocket.test')
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill(a.email)
  await page.getByLabel('Password', { exact: true }).fill(a.password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
}
/** Opens a page through the bottom bar, the way a person on a phone would. */
export const tab = (page: Page, name: 'Home' | 'Pockets' | 'Pay' | 'History' | 'Profile') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click()
/** The sheet on top. One that is closing can still be on screen for a moment. */
export const sheet = (page: Page) => page.getByRole('dialog').last()
export const wallet = (page: Page) => page.getByRole('region', { name: 'Wallet', exact: true })
export async function openPocket(page: Page, name: string) {
  await tab(page, 'Pockets')
  await page.getByRole('link', { name: new RegExp(`^${name} `) }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
}
/** The value next to a label in a summary list. */
export const row = (page: Page, label: string) => page.locator('dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd').first()

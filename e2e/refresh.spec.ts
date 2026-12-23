import { demo, expect, openPocket, test, wallet } from './app'

test('a refresh the moment a change lands keeps it, every time', async ({ page }) => {
  await demo(page)
  await page.reload()
  for (let total = 11_000; total <= 15_000; total += 1000) {
    await page.getByRole('button', { name: 'Add Money' }).click()
    await page.keyboard.type('1000')
    await page.keyboard.press('Enter')
    await page.getByText('₹1,000 added to Unallocated').waitFor()
    await page.reload()
    await expect(wallet(page)).toContainText(`₹${total.toLocaleString('en-IN')}`)
  }
  await openPocket(page, 'PS5')
  await page.getByRole('button', { name: 'Pause Goal' }).click()
  await page.getByRole('button', { name: 'Resume Goal' }).waitFor()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Resume Goal' })).toBeVisible()
})

test('two tabs share one wallet', async ({ page, context }) => {
  await demo(page)
  const second = await context.newPage()
  await second.goto('/home')
  await expect(wallet(second)).toContainText('₹10,000')
  await page.getByRole('button', { name: 'Add Money' }).click()
  await page.keyboard.type('500')
  await page.keyboard.press('Enter')
  await expect(wallet(second)).toContainText('₹10,500')
  await page.close()
  await second.getByRole('button', { name: 'Add Money' }).click()
  await second.keyboard.type('500')
  await second.keyboard.press('Enter')
  await expect(wallet(second)).toContainText('₹11,000')
})

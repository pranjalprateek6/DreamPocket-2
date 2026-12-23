import { beforeAll, beforeEach, expect, it } from 'vitest'
import { key, setup, type Ctx } from './setup'

let t: Ctx
beforeAll(async () => { t = await setup() })
beforeEach(() => t.call(t.demo, 'reset_demo'))

async function pay(over: Record<string, unknown> = {}) {
  const s = await t.snap(t.demo)
  const offer = s.offers.find((o) => o.merchant === (over.p_merchant ?? 'Gaming Store'))
  return t.call(t.demo, 'pay', {
    p_merchant: 'Gaming Store', p_category: 'Gaming', p_amount: 2000, p_goal: t.pocket(s, 'PS5').id,
    p_offer: offer?.id ?? null, p_outcome: 'success', p_key: key(), ...over,
  })
}
const saved = async () => {
  const s = await t.snap(t.demo)
  return [...s.goals.map((g) => g.saved_amount), s.wallet.unallocated, s.wallet.balance]
}

it('matches the worked example: ₹2,000 from PS5 leaves ₹3,000 and earns ₹100 cashback', async () => {
  const r = await pay()
  expect(r).toMatchObject({ status: 'success', cashback: 100, coins: 20 })
  expect(await saved()).toEqual([3000, 3000, 1500, 500, 8000])
  const s = await t.snap(t.demo)
  const cb = s.cashback.find((c) => c.transaction_id === r.transaction_id)!
  expect(cb).toMatchObject({ status: 'pending', amount: 100 })
  await t.call(t.demo, 'resolve_cashback', { p_id: cb.id, p_confirm: true })
  expect(await saved()).toEqual([3000, 3000, 1500, 600, 8100])
  await expect(t.call(t.demo, 'resolve_cashback', { p_id: cb.id, p_confirm: true })).rejects.toThrow(/already been settled/)
})

it('failed payments deduct nothing', async () => {
  expect(await pay({ p_outcome: 'failed' })).toMatchObject({ status: 'failed' })
  expect(await saved()).toEqual([5000, 3000, 1500, 500, 10000])
})

it('pending payments deduct only when they settle, once', async () => {
  const r = await pay({ p_outcome: 'pending' })
  expect(await saved()).toEqual([5000, 3000, 1500, 500, 10000])
  await t.call(t.demo, 'resolve_payment', { p_tx: r.transaction_id, p_success: true })
  expect(await saved()).toEqual([3000, 3000, 1500, 500, 8000])
  await expect(t.call(t.demo, 'resolve_payment', { p_tx: r.transaction_id, p_success: true })).rejects.toThrow(/already settled/)
})

it('a pending payment fails if the pocket was spent meanwhile', async () => {
  const r = await pay({ p_amount: 4000, p_outcome: 'pending' })
  await pay({ p_amount: 3000 })
  expect(await t.call(t.demo, 'resolve_payment', { p_tx: r.transaction_id, p_success: true })).toMatchObject({ status: 'failed' })
  expect((await saved())[0]).toBe(2000)
})

it('refunds restore the original pocket, cancel cashback and take back coins', async () => {
  const r = await pay()
  await t.call(t.demo, 'refund_payment', { p_tx: r.transaction_id })
  expect(await saved()).toEqual([5000, 3000, 1500, 500, 10000])
  const s = await t.snap(t.demo)
  expect(s.coins).toBe(750)
  expect(s.cashback.find((c) => c.transaction_id === r.transaction_id)?.status).toBe('rejected')
  expect(s.transactions.find((x) => x.id === r.transaction_id)?.status).toBe('refunded')
  await expect(t.call(t.demo, 'refund_payment', { p_tx: r.transaction_id })).rejects.toThrow(/Only successful/)
})

it('refunding after cashback was credited takes it back, even with nothing unallocated', async () => {
  const r = await pay()
  const cb = (await t.snap(t.demo)).cashback.find((c) => c.transaction_id === r.transaction_id)!
  await t.call(t.demo, 'resolve_cashback', { p_id: cb.id, p_confirm: true })
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 570, p_key: key() })
  await t.call(t.demo, 'refund_payment', { p_tx: r.transaction_id })
  expect(await saved()).toEqual([4930, 3570, 1500, 0, 10000])
})

it('a double tap pays once', async () => {
  const k = key()
  const a = await pay({ p_key: k })
  const b = await pay({ p_key: k })
  expect(b).toMatchObject({ transaction_id: a.transaction_id, duplicate: true })
  expect((await saved())[0]).toBe(3000)
})

it('refuses more than the pocket holds, and offers from another merchant', async () => {
  await expect(pay({ p_amount: 5001 })).rejects.toThrow(/PS5 has ₹5,000/)
  const amazon = (await t.snap(t.demo)).offers.find((o) => o.merchant === 'Amazon')!
  await expect(pay({ p_offer: amazon.id })).rejects.toThrow(/not valid at this merchant/)
})

it('discounts reduce what the pocket pays; caps and minimum spend apply', async () => {
  const s = await t.snap(t.demo)
  const myntra = s.offers.find((o) => o.merchant === 'Myntra')!
  await t.call(t.demo, 'activate_offer', { p_offer: myntra.id })
  await pay({ p_merchant: 'Myntra', p_amount: 1000 })
  expect((await saved())[0]).toBe(4100)
  await pay({ p_merchant: 'Myntra', p_amount: 998 })
  expect((await saved())[0]).toBe(3102)
  const amazon = s.offers.find((o) => o.merchant === 'Amazon')!
  await t.call(t.demo, 'activate_offer', { p_offer: amazon.id })
  expect(await pay({ p_merchant: 'Amazon', p_amount: 499 })).toMatchObject({ cashback: 0 })
})

it('pays from Unallocated without touching any pocket', async () => {
  await pay({ p_goal: null, p_amount: 300, p_offer: null, p_merchant: 'Corner Shop' })
  expect(await saved()).toEqual([5000, 3000, 1500, 200, 9700])
})

it('payments left pending use up an offer, so its limit cannot be passed by settling them later', async () => {
  const myntra = (await t.snap(t.demo)).offers.find((o) => o.merchant === 'Myntra')!
  await t.call(t.demo, 'activate_offer', { p_offer: myntra.id })
  const limit = myntra.uses_per_user
  const held: { transaction_id: string }[] = []
  for (let i = 0; i <= limit; i++) held.push(await pay({ p_merchant: 'Myntra', p_amount: 1000, p_outcome: 'pending' }) as { transaction_id: string })
  const amounts = async () => { const { transactions } = await t.snap(t.demo); return held.map((h) => transactions.find((x) => x.id === h.transaction_id)!.amount).map(Number) }
  expect(await amounts()).toEqual([...Array(limit).fill(900), 1000])

  // One that fails gives its use back.
  await t.call(t.demo, 'resolve_payment', { p_tx: held[0].transaction_id, p_success: false })
  for (const h of held.slice(1)) await t.call(t.demo, 'resolve_payment', { p_tx: h.transaction_id, p_success: true })
  expect((await saved())[0]).toBe(5000 - 900 * (limit - 1) - 1000)
  await pay({ p_merchant: 'Myntra', p_amount: 1000 })
  expect((await saved())[0]).toBe(5000 - 900 * limit - 1000)
})

it('a pending payment still earns its cashback when it is the last use of an offer', async () => {
  const s = await t.snap(t.demo)
  const offer = s.offers.find((o) => o.merchant === 'Gaming Store')!
  const used = s.transactions.filter((x) => x.type === 'payment' && ['success', 'pending'].includes(x.status) && x.meta.offer_id === offer.id).length
  const ids = []
  for (let i = used; i < offer.uses_per_user; i++) ids.push((await pay({ p_amount: 500, p_outcome: 'pending' }) as { transaction_id: string }).transaction_id)
  expect(await t.call(t.demo, 'resolve_payment', { p_tx: ids.at(-1), p_success: true })).toMatchObject({ status: 'success', cashback: 25 })
})

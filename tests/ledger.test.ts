import { beforeAll, beforeEach, expect, it } from 'vitest'
import { key, setup, type Ctx } from './setup'

let t: Ctx
beforeAll(async () => { t = await setup() })
beforeEach(() => t.call(t.demo, 'reset_demo'))

const total = async () => {
  const s = await t.snap(t.demo)
  return { balance: s.wallet.balance, parts: s.wallet.unallocated + s.goals.reduce((a, g) => a + g.saved_amount, 0) }
}

it('starts from the published demo balances', async () => {
  const s = await t.snap(t.demo)
  expect(s.wallet).toMatchObject({ balance: 10000, unallocated: 500 })
  expect(s.goals.map((g) => [g.name, g.saved_amount, g.target_amount])).toEqual([
    ['PS5', 5000, 50000], ['Goa Trip', 3000, 12000], ['Nike Shoes', 1500, 15000],
  ])
  expect([s.coins, s.streak, s.subscription?.status]).toEqual([750, 6, 'expired'])
})

it('adds money to Unallocated only', async () => {
  await t.call(t.demo, 'add_money', { p_amount: 1000, p_key: key() })
  const s = await t.snap(t.demo)
  expect(s.wallet).toMatchObject({ balance: 11000, unallocated: 1500 })
  expect(t.pocket(s, 'PS5').saved_amount).toBe(5000)
})

it('allocates without changing the wallet total', async () => {
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 500, p_key: key() })
  const s = await t.snap(t.demo)
  expect(t.pocket(s, 'Goa Trip').saved_amount).toBe(3500)
  expect(s.wallet).toMatchObject({ balance: 10000, unallocated: 0 })
})

it('ignores a repeated request with the same key', async () => {
  const k = key()
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 100, p_key: k })
  expect(await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 100, p_key: k })).toMatchObject({ duplicate: true })
  await t.call(t.demo, 'add_money', { p_amount: 50, p_key: 'same-key-1' })
  await t.call(t.demo, 'add_money', { p_amount: 50, p_key: 'same-key-1' })
  const s = await t.snap(t.demo)
  expect(t.pocket(s, 'Goa Trip').saved_amount).toBe(3100)
  expect(s.wallet.balance).toBe(10050)
})

it.each([
  ['more than is unallocated', 501, /₹500 unallocated/],
  ['zero', 0, /above ₹0/],
  ['a negative amount', -10, /above ₹0/],
  ['fractions of a paisa', 1.234, /two decimal/],
])('refuses to allocate %s', async (_, amount, message) => {
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await expect(t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: amount, p_key: key() })).rejects.toThrow(message)
  expect(await total()).toEqual({ balance: 10000, parts: 10000 })
})

it('moves money between pockets and back to Unallocated', async () => {
  const s0 = await t.snap(t.demo)
  const [ps5, goa] = [t.pocket(s0, 'PS5'), t.pocket(s0, 'Goa Trip')]
  await t.call(t.demo, 'reallocate', { p_from: ps5.id, p_to: goa.id, p_amount: 1000, p_key: key() })
  await t.call(t.demo, 'reallocate', { p_from: goa.id, p_to: null, p_amount: 250, p_key: key() })
  const s = await t.snap(t.demo)
  expect([t.pocket(s, 'PS5').saved_amount, t.pocket(s, 'Goa Trip').saved_amount, s.wallet.unallocated]).toEqual([4000, 3750, 750])
  await expect(t.call(t.demo, 'reallocate', { p_from: ps5.id, p_to: goa.id, p_amount: 4001, p_key: key() })).rejects.toThrow(/PS5 has ₹4,000/)
  await expect(t.call(t.demo, 'reallocate', { p_from: ps5.id, p_to: ps5.id, p_amount: 1, p_key: key() })).rejects.toThrow(/different pocket/)
})

it('never overfills a pocket', async () => {
  await t.call(t.demo, 'add_money', { p_amount: 20000, p_key: key() })
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await expect(t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 9001, p_key: key() })).rejects.toThrow(/only needs ₹9,000/)
})

it('archiving returns the money, and restoring respects the plan limit', async () => {
  const nike = t.pocket(await t.snap(t.demo), 'Nike Shoes')
  await t.call(t.demo, 'set_goal_status', { p_goal: nike.id, p_status: 'archived' })
  const s = await t.snap(t.demo)
  expect(t.pocket(s, 'Nike Shoes')).toMatchObject({ status: 'archived', saved_amount: 0 })
  expect(s.wallet).toMatchObject({ balance: 10000, unallocated: 2000 })
  await expect(t.call(t.demo, 'set_goal_status', { p_goal: nike.id, p_status: 'active' })).rejects.toThrow(/Free plan/)
})

it('pausing stops new savings until resumed', async () => {
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await t.call(t.demo, 'set_goal_status', { p_goal: goa.id, p_status: 'paused' })
  await expect(t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 10, p_key: key() })).rejects.toThrow(/Resume Goa Trip/)
  await t.call(t.demo, 'set_goal_status', { p_goal: goa.id, p_status: 'active' })
  await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 10, p_key: key() })
})

it('Free allows one open pocket; Plus is unlimited; lapsing keeps every pocket', async () => {
  const u = await t.signUp('limits@example.test')
  const { goal_id } = await t.call(u, 'create_goal', t.goalArgs())
  await expect(t.call(u, 'create_goal', t.goalArgs({ p_name: 'Second' }))).rejects.toThrow(/Free plan includes 1 active pocket/)
  await t.call(u, 'set_goal_status', { p_goal: goal_id, p_status: 'completed' })
  await t.call(u, 'create_goal', t.goalArgs({ p_name: 'Second' }))
  await t.call(u, 'start_plus', { p_key: key() })
  await t.call(u, 'create_goal', t.goalArgs({ p_name: 'Third', p_theme: 'brass' }))
  await t.call(u, 'create_goal', t.goalArgs({ p_name: 'Fourth' }))
  await t.call(u, 'expire_plus')
  const s = await t.snap(u)
  expect(s.goals.filter((g) => g.status === 'active')).toHaveLength(3)
  expect(s.subscription?.status).toBe('expired')
  await expect(t.call(u, 'create_goal', t.goalArgs({ p_name: 'Fifth' }))).rejects.toThrow(/Free plan/)
})

it('Auto Save runs when due, catches up, and skips when money is short', async () => {
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  await t.call(t.demo, 'save_auto_rule', { p_goal: goa.id, p_amount: 200, p_frequency: 'daily', p_active: true })
  await t.db.query("update auto_save_rules set next_run_at = now() - interval '2 days 1 hour' where goal_id = $1", [goa.id])
  await t.call(t.demo, 'sync_account')
  await t.call(t.demo, 'sync_account')
  const s = await t.snap(t.demo)
  expect(t.pocket(s, 'Goa Trip').saved_amount).toBe(3400)
  expect(s.wallet.unallocated).toBe(100)
  expect(s.notifications.some((n) => n.title === 'Auto Save skipped for Goa Trip')).toBe(true)
  expect(new Date(s.auto_rules[0].next_run_at).getTime()).toBeGreaterThan(Date.now())
})

it('rejects any write that would unbalance the ledger', async () => {
  await expect(t.db.query('update wallets set balance = balance + 1 where user_id = $1', [t.demo])).rejects.toThrow(/out of balance/)
  await expect(t.db.query('update savings_goals set saved_amount = saved_amount + 1 where user_id = $1', [t.demo])).rejects.toThrow(/out of balance/)
})

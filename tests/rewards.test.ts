import { beforeAll, beforeEach, expect, it } from 'vitest'
import { key, setup, type Ctx } from './setup'

let t: Ctx
beforeAll(async () => { t = await setup() })
beforeEach(() => t.call(t.demo, 'reset_demo'))

it('issues each milestone once, even after spending and saving again', async () => {
  const u = await t.signUp('milestones@example.test')
  await t.call(u, 'add_money', { p_amount: 3000, p_key: key() })
  const r = await t.call(u, 'create_goal', t.goalArgs({ p_name: 'Controller', p_category: 'Gaming', p_initial: 500 }))
  expect(r.events.milestones.map((m: any) => [m.percent, m.coins, !!m.voucher])).toEqual([[10, 50, false], [25, 100, true], [50, 250, true]])
  await t.call(u, 'reallocate', { p_from: r.goal_id, p_to: null, p_amount: 500, p_key: key() })
  const again = await t.call(u, 'allocate', { p_goal: r.goal_id, p_amount: 500, p_key: key() })
  expect(again.events.milestones).toEqual([])
  const s = await t.snap(u)
  expect(s.coins).toBe(100 + 400)
  expect(s.redemptions.filter((x) => x.source === 'milestone')).toHaveLength(2)
  expect(s.rewards.find((x) => x.id === s.redemptions[0].reward_id)?.category).toBe('Gaming')
})

it('completing a fully funded pocket finishes the challenge; completing early does not', async () => {
  const u = await t.signUp('complete@example.test')
  await t.call(u, 'add_money', { p_amount: 2000, p_key: key() })
  const challenge = (await t.snap(u)).challenges.find((c) => c.slug === 'first-goal')!
  await t.call(u, 'join_challenge', { p_challenge: challenge.id })
  const early = await t.call(u, 'create_goal', t.goalArgs({ p_initial: 100 }))
  expect((await t.call(u, 'set_goal_status', { p_goal: early.goal_id, p_status: 'completed' })).events.challenges).toEqual([])
  const full = await t.call(u, 'create_goal', t.goalArgs({ p_initial: 1000 }))
  const done = await t.call(u, 'set_goal_status', { p_goal: full.goal_id, p_status: 'completed' })
  expect(done.events.challenges).toEqual([{ title: 'Complete your first savings goal', coins: 500 }])
})

it('saving today turns the demo streak into seven days and pays both rewards', async () => {
  const goa = t.pocket(await t.snap(t.demo), 'Goa Trip')
  const r = await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 50, p_key: key() })
  expect(r.events).toMatchObject({ streak: 7, streak_bonus: 100, challenges: [{ title: 'Seven-day saving streak', coins: 150 }] })
  const second = await t.call(t.demo, 'allocate', { p_goal: goa.id, p_amount: 50, p_key: key() })
  expect(second.events).toMatchObject({ streak: 7, streak_bonus: 0, challenges: [] })
  expect((await t.snap(t.demo)).coins).toBe(1000)
})

it('spends DreamCoins once per request and never below zero', async () => {
  const s = await t.snap(t.demo)
  const reward = (slug: string) => s.rewards.find((r) => r.slug === slug)!.id
  const k = key()
  const a = await t.call(t.demo, 'buy_reward', { p_reward: reward('gaming-250'), p_key: k })
  const b = await t.call(t.demo, 'buy_reward', { p_reward: reward('gaming-250'), p_key: k })
  expect(a.code).toMatch(/^DEMO-GAMI-[0-9A-F]{8}$/)
  expect(b.code).toBe(a.code)
  expect((await t.snap(t.demo)).coins).toBe(250)
  await expect(t.call(t.demo, 'buy_reward', { p_reward: reward('solemate-15'), p_key: key() })).rejects.toThrow(/50 more DreamCoins/)
  await expect(t.call(t.demo, 'buy_reward', { p_reward: reward('plus-lounge'), p_key: key() })).rejects.toThrow(/Plus members/)
})

it('walks a voucher from available to claimed to redeemed', async () => {
  const v = (await t.snap(t.demo)).redemptions.find((r) => r.status === 'available')!
  await expect(t.call(t.demo, 'redeem_voucher', { p_redemption: v.id })).rejects.toThrow(/Only claimed/)
  const { code } = await t.call(t.demo, 'claim_voucher', { p_redemption: v.id })
  expect((await t.call(t.demo, 'claim_voucher', { p_redemption: v.id })).code).toBe(code)
  await t.call(t.demo, 'redeem_voucher', { p_redemption: v.id })
  expect((await t.snap(t.demo)).redemptions.find((r) => r.id === v.id)?.status).toBe('redeemed')
})

it('Plus multiplies coins, unlocks Plus rewards and logs an off-wallet charge', async () => {
  const u = await t.signUp('plus@example.test')
  await t.call(u, 'add_money', { p_amount: 1000, p_key: key() })
  await t.call(u, 'start_plus', { p_key: key() })
  const r = await t.call(u, 'create_goal', t.goalArgs({ p_initial: 100 }))
  expect(r.events.milestones[0].coins).toBe(75)
  const s = await t.snap(u)
  expect(s.wallet.balance).toBe(1000)
  expect(s.transactions.find((x) => x.type === 'subscription')?.amount).toBe(199)
  await t.call(u, 'cancel_plus')
  expect((await t.snap(u)).subscription?.status).toBe('cancelling')
})

it('expired vouchers cannot be claimed', async () => {
  const v = (await t.snap(t.demo)).redemptions.find((r) => r.status === 'available')!
  await t.db.query("update reward_redemptions set expires_at = now() - interval '1 minute' where id = $1", [v.id])
  await expect(t.call(t.demo, 'claim_voucher', { p_redemption: v.id })).rejects.toThrow(/expired/)
  await t.call(t.demo, 'sync_account')
  expect((await t.snap(t.demo)).redemptions.find((r) => r.id === v.id)?.status).toBe('expired')
})

it('lists DreamCoins newest first', async () => {
  const c = await setup()
  const dates = (await c.snap(c.demo)).coin_entries.map((e) => Date.parse(e.created_at))
  expect(dates.length).toBeGreaterThan(5)
  expect(dates).toEqual([...dates].sort((a, b) => b - a))
})

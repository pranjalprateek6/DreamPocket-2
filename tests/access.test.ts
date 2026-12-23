import { beforeAll, expect, it } from 'vitest'
import { callAs } from '@/lib/backend/schema'
import { key, setup, type Ctx } from './setup'

let t: Ctx
let other: string
beforeAll(async () => {
  t = await setup()
  other = await t.signUp('other@example.test')
})

/** Runs raw SQL the way a user with the public API key could. */
const as = (user: string | null, sql: string, params: unknown[] = []) =>
  t.db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(user ? { sub: user } : {})])
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
    return (await tx.query<any>(sql, params)).rows
  })

const own = ['users', 'profiles', 'wallets', 'savings_goals', 'transactions', 'savings_allocations', 'auto_save_rules', 'subscriptions',
  'dreamcoins_ledger', 'reward_redemptions', 'milestone_claims', 'offer_activations', 'cashback_records', 'user_challenges', 'notifications']

it('row-level security is on for every public table', async () => {
  const { rows } = await t.db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity")
  expect(rows).toEqual([])
})

it.each(own)('%s shows a user only their own rows', async (table) => {
  const col = table === 'users' ? 'id' : 'user_id'
  expect(await as(other, `select 1 from public.${table} where ${col} <> $1`, [other])).toEqual([])
  expect((await as(t.admin, `select 1 from public.${table} where ${col} = $1 limit 1`, [t.demo])).length).toBe(1)
})

it.each([...own, 'app_settings', 'subscription_plans', 'milestone_rules', 'rewards', 'merchant_offers', 'saving_challenges'])(
  '%s cannot be written or read around the API', async (table) => {
    await expect(as(other, `delete from public.${table}`)).rejects.toThrow(/permission denied/)
    await expect(as(other, `insert into public.${table} default values`)).rejects.toThrow(/permission denied/)
    await expect(as(null, `select * from public.${table}`)).rejects.toThrow(/permission denied/)
  })

it('users cannot make themselves admin or edit balances', async () => {
  await expect(as(other, "update public.users set role = 'admin'")).rejects.toThrow(/permission denied/)
  await expect(as(other, 'update public.wallets set balance = 1000000')).rejects.toThrow(/permission denied/)
})

it('internal helpers are not callable', async () => {
  const { rows } = await t.db.query<{ f: string }>(
    "select p.proname as f from pg_proc p where p.pronamespace = 'app_private'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') order by 1")
  expect(rows.map((r) => r.f)).toEqual(['current_streak', 'fail', 'is_admin', 'ist', 'require_admin', 'savings_by_day', 'uid'])
})

it('signed-out visitors cannot call anything', async () => {
  const { rows } = await t.db.query("select proname from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')")
  expect(rows).toEqual([])
})

it('every admin function refuses normal users', async () => {
  const { rows } = await t.db.query<{ name: string; args: string }>(
    "select proname as name, coalesce((select string_agg('null::' || format_type(x, null), ', ') from unnest(proargtypes) x), '') as args from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin_%'")
  expect(rows.length).toBeGreaterThan(9)
  for (const f of rows) await expect(as(other, `select public.${f.name}(${f.args})`), f.name).rejects.toThrow(/Only admins/)
})

it("one user cannot act on another user's records", async () => {
  const s = await t.snap(t.demo)
  const goal = s.goals[0].id
  const tx = s.transactions.find((x) => x.type === 'payment' && x.status === 'success')!.id
  await t.call(other, 'add_money', { p_amount: 1000, p_key: key() })
  const attempts: [string, Record<string, unknown>][] = [
    ['allocate', { p_goal: goal, p_amount: 10, p_key: key() }],
    ['reallocate', { p_from: goal, p_to: null, p_amount: 10, p_key: key() }],
    ['set_goal_status', { p_goal: goal, p_status: 'archived' }],
    ['pay', { p_merchant: 'X', p_category: 'Food', p_amount: 1, p_goal: goal, p_offer: null, p_outcome: 'success', p_key: key() }],
    ['refund_payment', { p_tx: tx }],
    ['claim_voucher', { p_redemption: s.redemptions[0].id }],
  ]
  for (const [fn, args] of attempts) await expect(t.call(other, fn, args), fn).rejects.toThrow(/does not exist/)
  await expect(t.call(other, 'reset_demo')).rejects.toThrow(/Only the demo account/)
  expect((await t.snap(t.demo)).wallet.balance).toBe(10000)
})

it('admin changes take effect for users', async () => {
  const s = await t.call(t.admin, 'admin_snapshot')
  expect(s.users.every((u: any) => u.balanced)).toBe(true)
  await t.call(t.admin, 'admin_save_milestone', { p_percent: 10, p_title: 'First step', p_coins: 80, p_voucher: false, p_enabled: true })
  await t.call(t.admin, 'admin_save_plan', { p_code: 'plus', p_name: 'DreamPocket Plus', p_price: 249, p_goal_limit: null, p_multiplier: 2, p_features: ['Unlimited'] })
  const offer = { merchant: 'Page & Co', category: 'Shopping', title: '10% demo cashback', kind: 'cashback_percent', percent: 10, min_spend: 0, max_benefit: 0, expires_at: '2099-01-01', uses_per_user: 2, plus_only: false, active: true }
  const id = await t.call(t.admin, 'admin_save_offer', { p: offer })
  const u = await t.signUp('configured@example.test')
  await t.call(u, 'add_money', { p_amount: 1000, p_key: key() })
  await t.call(u, 'start_plus', { p_key: key() })
  const g = await t.call(u, 'create_goal', t.goalArgs({ p_initial: 100 }))
  expect(g.events.milestones[0]).toMatchObject({ coins: 160, title: 'First step' })
  expect((await t.snap(u)).subscription?.price).toBe(249)
  await t.call(u, 'activate_offer', { p_offer: id })
  expect(await t.call(u, 'pay', { p_merchant: 'Page & Co', p_category: 'Shopping', p_amount: 500, p_goal: null, p_offer: id, p_outcome: 'success', p_key: key() })).toMatchObject({ cashback: 50 })
  await t.call(t.admin, 'admin_restore_defaults')
  expect((await t.snap(u)).plans.find((p) => p.code === 'plus')?.price).toBe(199)
})

it('anonymous Supabase sign-ins get their own demo copy', async () => {
  const { rows } = await t.db.query<{ id: string }>('insert into auth.users (is_anonymous) values (true) returning id')
  const s = await t.snap(rows[0].id)
  expect([s.user.is_demo, s.wallet.balance, s.coins]).toEqual([true, 10000, 750])
})

it('returns null from functions with no result, as Supabase does', async () => {
  const c = await setup()
  const { profile: p } = await c.snap(c.demo)
  expect(await c.call(c.demo, 'update_profile', { p_name: 'Aarav N', p_avatar: null, p_theme: p.theme, p_prefs: p.notification_prefs })).toBeNull()
})

it('saves to disk after a call that changed something, and not after a read', async () => {
  const c = await setup()
  let saves = 0
  const save = async () => { saves++ }
  await callAs(c.db, c.demo, 'get_snapshot', {}, save)
  expect(saves).toBe(0)
  await callAs(c.db, c.demo, 'add_money', { p_amount: 100, p_key: key() }, save)
  expect(saves).toBe(1)
})

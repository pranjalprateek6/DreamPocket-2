import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { beforeAll, expect, test } from 'vitest'
import { callAs } from '@/lib/backend/schema'
import type { Snapshot } from '@/lib/types'

/**
 * The other database tests run as a superuser, which a Supabase project does not give you. This runs the same migration
 * files with a project's real limits, then signs people up the way Supabase Auth does.
 */
let db: PGlite
const join = async (id: string, email: string | null, anonymous = false) => {
  await db.exec('set role supabase_auth_admin')
  try {
    await db.query('insert into auth.users (id, email, raw_user_meta_data, is_anonymous, created_at) values ($1, $2, $3, $4, now())', [id, email, email ? { full_name: 'Test Person' } : {}, anonymous])
  } finally { await db.exec('reset role') }
  return id
}
const guest = '00000000-0000-4000-8000-000000000001', person = '00000000-0000-4000-8000-000000000002'

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } })
  await db.exec(readFileSync('tests/supabase_roles.sql', 'utf8'))
  await db.exec('set role project_owner')
  for (const file of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
  await db.exec('reset role')
  await join(guest, null, true)
  await join(person, 'person@example.com')
})

test('an anonymous visitor gets their own copy of the demo', async () => {
  const s = await callAs<Snapshot>(db, guest, 'get_snapshot')
  expect(Number(s.wallet.balance)).toBe(10_000)
  expect(s.goals.map((g) => g.name).sort()).toEqual(['Goa Trip', 'Nike Shoes', 'PS5'])
})

test('a new account starts empty and can save', async () => {
  await callAs(db, person, 'add_money', { p_amount: 1000, p_key: 'supabase-1' })
  const s = await callAs<Snapshot>(db, person, 'get_snapshot')
  expect([Number(s.wallet.balance), s.goals.length]).toEqual([1000, 0])
})

test('the API roles can write to no table, and signed-out visitors can call nothing', async () => {
  const { rows: writable } = await db.query<{ t: string }>(`
    select format('%s %s', r, c.relname) as t from pg_class c cross join unnest(array['anon', 'authenticated']) r
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege(r, c.oid, 'insert, update, delete, truncate')`)
  const { rows: callable } = await db.query<{ f: string }>(`
    select p.proname as f from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')`)
  const { rows: open } = await db.query<{ t: string }>(`
    select relname as t from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)
  expect({ writable, callable, open }).toEqual({ writable: [], callable: [], open: [] })
})

test('making someone an admin takes the one statement in the guide', async () => {
  await expect(callAs(db, person, 'admin_snapshot')).rejects.toThrow()
  await db.exec(`set role project_owner; update public.users set role = 'admin' where email = 'person@example.com'; reset role`)
  expect(await callAs(db, person, 'admin_snapshot')).toBeTruthy()
})

test('clearing out old demo visitors removes everything they had', async () => {
  const old = await join('00000000-0000-4000-8000-000000000003', null, true)
  await db.exec(`set role project_owner; delete from auth.users where is_anonymous is true and id = '${old}'; reset role`)
  const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from public.savings_allocations where user_id = $1`, [old])
  expect(rows[0].n).toBe(0)
  expect(Number((await callAs<Snapshot>(db, guest, 'get_snapshot')).wallet.balance)).toBe(10_000)
})

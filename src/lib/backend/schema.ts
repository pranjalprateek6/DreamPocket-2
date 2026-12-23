import type { PGlite, Transaction } from '@electric-sql/pglite'
import shim from '@sql/local/auth_shim.sql?raw'
import seed from '@sql/local/seed.sql?raw'

// The same migration files that run on Supabase, applied in filename order.
const migrations = Object.entries(
  import.meta.glob<string>('@sql/migrations/*.sql', { query: '?raw', import: 'default', eager: true }),
).sort(([a], [b]) => a.localeCompare(b))

export async function migrate(db: PGlite) {
  await db.exec('create schema if not exists local; create table if not exists local.migrations (name text primary key)')
  const { rows } = await db.query<{ name: string }>('select name from local.migrations')
  const done = new Set(rows.map((r) => r.name))
  const steps: [string, string][] = [
    ['auth_shim', shim],
    ...migrations.map(([path, sql]): [string, string] => [path.split('/').pop()!, sql]),
    ['seed', seed],
  ]
  for (const [name, sql] of steps) {
    if (done.has(name)) continue
    await db.transaction(async (tx) => {
      await tx.exec(sql)
      await tx.query('insert into local.migrations values ($1)', [name])
    })
  }
}

/**
 * PGlite's worker passes on only the message of an error. These two carry the Postgres code and hint
 * across inside it, so the page can tell "you are over your limit" from "something broke".
 */
const MARK = 'pg:'
export function packError(e: unknown): Error {
  const { message, code, hint } = e as { message?: string; code?: string; hint?: string }
  return new Error(MARK + JSON.stringify({ message, code, hint }))
}
export function unpackError(e: unknown): unknown {
  const text = (e as Error)?.message
  return text?.startsWith(MARK) ? Object.assign(new Error(), JSON.parse(text.slice(MARK.length))) : e
}

type Transactor = { transaction<R>(fn: (tx: Transaction) => Promise<R>): Promise<R | undefined> }

/**
 * Calls an API function the way Supabase does: as the signed-in user's role, with row-level security on.
 * `save` runs after the commit, and only if the call wrote something.
 */
export async function callAs<T>(
  db: Transactor,
  userId: string | null,
  fn: string,
  args: Record<string, unknown> = {},
  save?: () => Promise<void>,
): Promise<T> {
  const names = Object.keys(args)
  if (![fn, ...names].every((n) => /^[a-z_]+$/.test(n))) throw new Error('Invalid function call')
  const params = names.map((n) => (typeof args[n] === 'number' ? String(args[n]) : args[n]))
  const done = await db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(userId ? { sub: userId } : {})])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    const { rows } = await tx.query<{ result: T; wrote: boolean }>(
      `select public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as result, pg_catalog.pg_current_xact_id_if_assigned() is not null as wrote`,
      params,
    )
    return rows[0]
  })
  if (done?.wrote) await save?.()
  // A void function gives an empty string here and null on Supabase. Match Supabase.
  return (done?.result === '' ? null : done?.result) as T
}

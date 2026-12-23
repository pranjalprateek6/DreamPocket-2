import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { callAs, migrate } from '@/lib/backend/schema'
import type { Snapshot } from '@/lib/types'

let n = 0
export const key = () => `test-key-${++n}`

export async function setup() {
  const db = await PGlite.create({ extensions: { pgcrypto } })
  await migrate(db)
  const idOf = async (email: string) =>
    (await db.query<{ id: string }>('select id from public.users where email = $1', [email])).rows[0].id
  const call = <T = any>(user: string | null, fn: string, args?: Record<string, unknown>) => callAs<T>(db, user, fn, args)
  const snap = (user: string) => call<Snapshot>(user, 'get_snapshot')
  const signUp = async (email: string) => {
    await db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2)', [email, { full_name: 'Test Person' }])
    return idOf(email)
  }
  const pocket = (s: Snapshot, name: string) => s.goals.find((g) => g.name === name)!
  const goalArgs = (over: Record<string, unknown> = {}) => ({
    p_name: 'Camera', p_target: 1000, p_category: 'Technology', p_description: '', p_target_date: '2099-01-01',
    p_cover: 'orbit', p_cover_image: null, p_theme: 'emerald', p_initial: 0, p_key: key(), ...over,
  })
  return { db, call, snap, signUp, pocket, goalArgs, demo: await idOf('demo@dreampocket.test'), admin: await idOf('admin@dreampocket.test') }
}
export type Ctx = Awaited<ReturnType<typeof setup>>

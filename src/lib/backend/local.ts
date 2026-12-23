import type { PGliteInterface } from '@electric-sql/pglite'
import { newKey } from '@/lib/keys'
import { callAs, unpackError } from './schema'
import { AppError, passwordProblem, toAppError, type Backend } from './types'

const DATA_DIR = 'idb://dreampocket'
const TOKEN = 'dreampocket.session'
const DEMO = 'demo@dreampocket.test'

type Local = PGliteInterface & {
  /** Writes the database to IndexedDB. Await it after every change, so a refresh straight afterwards keeps it. */
  save(): Promise<void>
}
let opening: Promise<Local> | null = null

async function create(): Promise<PGliteInterface & { syncToFs(): Promise<void> }> {
  if ('locks' in navigator) {
    const { PGliteWorker } = await import('@electric-sql/pglite/worker')
    const worker = new Worker(new URL('./local.worker.ts', import.meta.url), { type: 'module' })
    return PGliteWorker.create(worker, { dataDir: DATA_DIR })
  }
  // Web Locks need HTTPS or localhost. Over plain http on a local network, run in this tab instead.
  const [{ PGlite }, { pgcrypto }, { migrate }] = await Promise.all([
    import('@electric-sql/pglite'), import('@electric-sql/pglite/contrib/pgcrypto'), import('./schema'),
  ])
  const db = await PGlite.create({ dataDir: DATA_DIR, extensions: { pgcrypto } })
  await migrate(db)
  return db
}

async function open(): Promise<Local> {
  const db = await create()
  // PGlite saves after every statement, reads included, at about 0.1s each. Turn that off and save on request.
  const save = db.syncToFs.bind(db)
  db.syncToFs = async () => {}
  return Object.assign(db, { save })
}

const db = () => (opening ??= open().catch((e) => { opening = null; throw e }))

const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('dreampocket') : null
const announce = () => channel?.postMessage('changed')

async function currentUser(): Promise<string | null> {
  const token = localStorage.getItem(TOKEN)
  if (!token) return null
  const { rows } = await (await db()).query<{ user_id: string }>('select user_id from auth.sessions where token = $1', [token])
  return rows[0]?.user_id ?? null
}

async function startSession(userId: string) {
  const token = newKey() + newKey()
  const pg = await db()
  await pg.query('insert into auth.sessions (token, user_id) values ($1, $2)', [token, userId])
  await pg.save()
  localStorage.setItem(TOKEN, token)
  announce()
}

async function checkPassword(email: string, password: string) {
  const { rows } = await (await db()).query<{ id: string }>(
    'select id from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)',
    [email.trim().toLowerCase(), password],
  )
  return rows[0]?.id ?? null
}

export const localBackend: Backend = {
  mode: 'local',
  // The worker reports in before the tables exist, so wait for a real query.
  async ready() { await (await db()).query('select 1') },
  session: currentUser,

  async signUp({ name, email, password }) {
    const problem = passwordProblem(password)
    if (problem) throw new AppError(problem, 'PASSWORD')
    try {
      const { rows } = await (await db()).query<{ id: string }>(
        `insert into auth.users (email, encrypted_password, raw_user_meta_data)
         values ($1, extensions.crypt($2, extensions.gen_salt('bf', 8)), $3) returning id`,
        [email.trim().toLowerCase(), password, { full_name: name.trim() }],
      )
      await startSession(rows[0].id)
      return { confirmEmail: false }
    } catch (cause) {
      const e = unpackError(cause)
      if ((e as { code?: string }).code === '23505') throw new AppError('An account with this email already exists. Log in instead.', 'EXISTS')
      throw toAppError(e)
    }
  },

  async signIn(email, password) {
    const id = await checkPassword(email, password)
    if (!id) throw new AppError('That email and password do not match an account.', 'CREDENTIALS')
    await startSession(id)
  },

  async signInDemo() {
    const { rows } = await (await db()).query<{ id: string }>('select id from auth.users where email = $1', [DEMO])
    await startSession(rows[0].id)
  },

  async signOut() {
    const pg = await db()
    await pg.query('delete from auth.sessions where token = $1', [localStorage.getItem(TOKEN) ?? ''])
    await pg.save()
    localStorage.removeItem(TOKEN)
    announce()
  },

  async changePassword(email, current, next) {
    const problem = passwordProblem(next)
    if (problem) throw new AppError(problem, 'PASSWORD')
    const id = await checkPassword(email, current)
    if (!id) throw new AppError('Your current password is not correct.', 'CREDENTIALS')
    const pg = await db()
    await pg.query(
      "update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf', 8)) where id = $1", [id, next])
    await pg.save()
  },

  async rpc<T>(fn: string, args?: Record<string, unknown>) {
    try {
      const pg = await db()
      const result = await callAs<T>(pg, await currentUser(), fn, args, pg.save)
      if (!/^(get_|admin_snapshot|sync_)/.test(fn)) announce()
      return result
    } catch (e) {
      throw toAppError(unpackError(e))
    }
  },

  onChange(listener) {
    channel?.addEventListener('message', listener)
    return () => channel?.removeEventListener('message', listener)
  },
}

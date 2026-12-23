import type { Backend } from './types'

export * from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Supabase when configured, otherwise Postgres in the browser. Only the one in use is downloaded. */
export const backend: Backend = url && key
  ? (await import('./supabase')).supabaseBackend(url, key)
  : (await import('./local')).localBackend

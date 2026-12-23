import { useQueryClient } from '@tanstack/react-query'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { backend } from './backend'
import type { AccountUser } from './types'

interface Session {
  status: 'booting' | 'ready' | 'failed'
  me: AccountUser | null
  /** Re-reads who is signed in. Call after any sign-in or sign-out. */
  refresh(): Promise<AccountUser | null>
  retry(): void
}
const Ctx = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Session['status']>('booting')
  const [me, setMe] = useState<AccountUser | null>(null)
  const client = useQueryClient()

  const refresh = useCallback(async () => {
    const next = (await backend.session()) ? await backend.rpc<AccountUser | null>('get_me') : null
    setMe((prev) => {
      if (prev?.id !== next?.id) client.clear()
      return next
    })
    return next
  }, [client])

  const boot = useCallback(async () => {
    setStatus('booting')
    try {
      await backend.ready()
      await refresh()
      setStatus('ready')
    } catch (e) {
      console.error(e)
      setStatus('failed')
    }
  }, [refresh])

  useEffect(() => { void boot() }, [boot])
  useEffect(() => backend.onChange(() => {
    void refresh().then(() => client.invalidateQueries())
  }), [client, refresh])

  const value = useMemo(() => ({ status, me, refresh, retry: () => void boot() }), [status, me, refresh, boot])
  return <Ctx value={value}>{children}</Ctx>
}

export function useSession() {
  const s = use(Ctx)
  if (!s) throw new Error('useSession outside SessionProvider')
  return s
}

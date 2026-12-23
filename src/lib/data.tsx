import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, use, useCallback, useState, type ReactNode } from 'react'
import { backend, toAppError, type AppError } from './backend'
import { useFeedback } from '@/components/ui/Feedback'
import { ErrorState, PageSkeleton } from '@/components/ui/States'
import type { ActionResult, AdminSnapshot, Snapshot } from './types'

const SnapCtx = createContext<Snapshot | null>(null)
const AdminCtx = createContext<AdminSnapshot | null>(null)

/** Loads everything the signed-in user can see and keeps it fresh. */
export function SnapshotProvider({ children }: { children: ReactNode }) {
  const q = useQuery({
    queryKey: ['snapshot'],
    queryFn: async () => {
      await backend.rpc('sync_account')
      return backend.rpc<Snapshot>('get_snapshot')
    },
    refetchInterval: 60_000,
  })
  if (q.data) return <SnapCtx value={q.data}>{children}</SnapCtx>
  if (q.error) return <ErrorState message={toAppError(q.error).message} onRetry={() => void q.refetch()} />
  return <PageSkeleton />
}
export function useSnap() {
  const s = use(SnapCtx)
  if (!s) throw new Error('useSnap outside SnapshotProvider')
  return s
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const q = useQuery({ queryKey: ['admin'], queryFn: () => backend.rpc<AdminSnapshot>('admin_snapshot') })
  if (q.data) return <AdminCtx value={q.data}>{children}</AdminCtx>
  if (q.error) return <ErrorState message={toAppError(q.error).message} onRetry={() => void q.refetch()} />
  return <PageSkeleton />
}
export function useAdmin() {
  const s = use(AdminCtx)
  if (!s) throw new Error('useAdmin outside AdminProvider')
  return s
}

/**
 * Runs an API function, refreshes every balance on screen, then reports what was unlocked.
 * Errors land in `error`; pass toastError when there is no form to show them next to.
 */
export function useAction(fn: string, opts: { success?: string; toastError?: boolean } = {}) {
  const client = useQueryClient()
  const { toast, celebrate } = useFeedback()
  const [error, setError] = useState<AppError | null>(null)
  const m = useMutation({
    mutationFn: (args: Record<string, unknown>) => backend.rpc<ActionResult | null>(fn, args),
  })
  const { mutateAsync } = m
  const run = useCallback(async (args: Record<string, unknown> = {}): Promise<ActionResult | null> => {
    setError(null)
    try {
      const result = (await mutateAsync(args)) ?? {}
      await client.invalidateQueries()
      if (opts.success) toast(opts.success)
      if (result.events) celebrate(result.events)
      return result
    } catch (e) {
      const err = toAppError(e)
      setError(err)
      if (opts.toastError) toast(err.message, 'bad')
      return null
    }
  }, [mutateAsync, client, toast, celebrate, opts.success, opts.toastError])
  return { run, busy: m.isPending, error, clearError: () => setError(null) }
}

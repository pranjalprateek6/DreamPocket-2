import { useSyncExternalStore } from 'react'

const query = typeof window === 'undefined' ? null : window.matchMedia('(min-width: 48rem)')
const watch = (cb: () => void) => { query?.addEventListener('change', cb); return () => query?.removeEventListener('change', cb) }
export const useWide = () => useSyncExternalStore(watch, () => query?.matches ?? true)

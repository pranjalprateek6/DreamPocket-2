import { AnimatePresence, motion } from 'framer-motion'
import { Check, CircleAlert, X } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { num } from '@/lib/format'
import type { UnlockEvents } from '@/lib/types'
import { ButtonLink, IconButton } from './Button'
import { ObjectThumb } from '../brand/Picture'

interface Toast { id: number; text: string; tone: 'good' | 'bad' }
interface Unlock { id: number; from: string; title: string; coins: number; voucher: string | null }
interface Feedback { toast(text: string, tone?: Toast['tone']): void; celebrate(e: UnlockEvents): void }
const Ctx = createContext<Feedback | null>(null)

/** Folds everything one action unlocked into a single notice. */
function summarise(e: UnlockEvents): Omit<Unlock, 'id'> | null {
  const ms = e.milestones ?? []
  const ch = e.challenges ?? []
  const bonus = e.streak_bonus ?? 0
  const coins = [...ms, ...ch].reduce((n, x) => n + x.coins, 0) + bonus
  const top = ms.at(-1)
  if (top) {
    return {
      from: top.goal, coins, voucher: ms.findLast((m) => m.voucher)?.voucher ?? null,
      title: top.percent === 100 ? 'Congratulations. This goal is fully funded.' : `Congratulations. You have reached ${top.percent}% of your savings target.`,
    }
  }
  if (ch.length) return { from: 'Challenge completed', title: ch.map((c) => c.title).join(' and '), coins, voucher: null }
  if (bonus) return { from: 'Saving streak', title: `${e.streak} days in a row`, coins, voucher: null }
  return null
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [unlock, setUnlock] = useState<Unlock | null>(null)
  const next = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const toast = useCallback((text: string, tone: Toast['tone'] = 'good') => {
    const id = ++next.current
    setToasts((t) => [...t.slice(-2), { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'bad' ? 6000 : 3500)
  }, [])
  const celebrate = useCallback((e: UnlockEvents) => {
    const u = summarise(e)
    if (!u) return
    clearTimeout(timer.current)
    setUnlock({ id: ++next.current, ...u })
    timer.current = setTimeout(() => setUnlock(null), 9000)
  }, [])

  // Shown as a popover and raised for each new notice, so it sits above an open sheet as well as the page.
  const region = useRef<HTMLDivElement>(null)
  const latest = Math.max(unlock?.id ?? 0, toasts.at(-1)?.id ?? 0)
  useEffect(() => {
    const el = region.current
    if (!latest || !el?.showPopover) return
    if (el.matches(':popover-open')) el.hidePopover()
    el.showPopover()
  }, [latest])

  return (
    <Ctx value={useMemo(() => ({ toast, celebrate }), [toast, celebrate])}>
      {children}
      <div ref={region} popover="manual" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] bottom-auto z-50 m-0 flex w-full flex-col overflow-visible border-0 bg-transparent text-fg items-center gap-2 px-4">
        <AnimatePresence>
          {unlock && (
            <motion.div key={unlock.id} layout initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -16, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
              className="pointer-events-auto relative w-full max-w-md overflow-hidden rounded-3xl pop p-4">
              <div className="flex items-start gap-3.5">
                <ObjectThumb kind="coins" className="size-16 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-muted">{unlock.from}</p>
                  <p className="title text-lg text-balance">{unlock.title}</p>
                  {unlock.coins > 0 && <p className="mt-1.5 font-medium">{num(unlock.coins)} DreamCoins added</p>}
                  {unlock.voucher && <p className="text-muted">{unlock.voucher} is ready to claim.</p>}
                  <ButtonLink to={unlock.voucher ? '/rewards' : '/coins'} size="sm" variant="secondary" className="mt-3" onClick={() => setUnlock(null)}>
                    {unlock.voucher ? 'View reward' : 'View DreamCoins'}
                  </ButtonLink>
                </div>
                <IconButton label="Dismiss" onClick={() => setUnlock(null)} className="-mt-2 -mr-2"><X className="size-4.5" /></IconButton>
              </div>
            </motion.div>
          )}
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}
              role={t.tone === 'bad' ? 'alert' : undefined}
              className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full pop px-5 py-3 font-medium">
              {t.tone === 'bad' ? <CircleAlert className="size-4.5 shrink-0 text-bad" aria-hidden /> : <Check className="size-4.5 shrink-0 text-accent-text" aria-hidden />}
              <span>{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx>
  )
}
export function useFeedback() {
  const f = use(Ctx)
  if (!f) throw new Error('useFeedback outside FeedbackProvider')
  return f
}

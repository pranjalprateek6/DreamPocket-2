import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { LogoMark, POCKET_PATH } from '@/components/brand/Logo'

/** Covers the time the database takes to open. The pocket fills while it waits. */
export function Splash({ ready, children }: { ready: boolean; children: ReactNode }) {
  const [held, setHeld] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setHeld(false), 900)
    return () => clearTimeout(t)
  }, [])
  const show = !ready || held
  return (
    <>
      {ready && children}
      <AnimatePresence>
        {show && (
          <motion.div role="status" aria-label="Opening DreamPocket" className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-bg px-6"
            initial={false} exit={{ opacity: 0 }} transition={{ duration: 0.25, delay: 0.15 }}>
            <motion.div className="flex flex-col items-center text-center" exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <svg viewBox="0 0 32 32" className="size-28" aria-hidden>
                <clipPath id="splash-pocket"><path d={POCKET_PATH} /></clipPath>
                <g clipPath="url(#splash-pocket)">
                  <path d={POCKET_PATH} fill="var(--fg)" />
                  {/* Fills once, then keeps lapping gently for as long as the database takes. */}
                  <motion.rect x="0" width="32" height="40" fill="var(--brand)" initial={{ y: 30 }} animate={{ y: [30, 15, 16.5, 15] }} transition={{ duration: 2.4, times: [0, 0.4, 0.7, 1], ease: 'easeInOut', repeat: Infinity, repeatType: 'reverse' }} />
                </g>
              </svg>
              <p className="display mt-7 text-4xl">DreamPocket</p>
              <p className="mt-3 text-lg text-muted">Save for what matters. Spend with purpose.</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export function BootFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      <LogoMark className="size-14" />
      <CircleAlert className="mt-8 size-6 text-bad" aria-hidden />
      <h1 className="title mt-3 text-2xl">DreamPocket could not open its database</h1>
      <p className="mt-2 text-muted">Private windows and blocked site storage can cause this. Allow storage for this site or use a normal window, then try again.</p>
      <Button className="mt-6" onClick={onRetry}>Try again</Button>
    </div>
  )
}

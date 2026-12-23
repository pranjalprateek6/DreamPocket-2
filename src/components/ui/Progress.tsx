import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { cx, inr } from '@/lib/format'

/** `steps` cuts the bar into countable parts: weeks, days or pockets. */
export function ProgressBar({ value, steps, color = 'var(--accent-mark)', label, className }: { value: number; steps?: number; color?: string; label: string; className?: string }) {
  const v = Math.max(0, Math.min(100, value))
  const parts = steps && steps > 1 && steps <= 10 ? steps : 1
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className={cx('flex h-3 gap-1', className)}>
      {Array.from({ length: parts }, (_, i) => (
        <span key={i} className="flex-1 overflow-hidden rounded-[3px] bg-track first:rounded-l-full last:rounded-r-full">
          <motion.span className="block h-full" style={{ background: color }} initial={false}
            animate={{ width: `${Math.max(0, Math.min(1, (v / 100) * parts - i)) * 100}%` }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        </span>
      ))}
    </div>
  )
}

/** An amount that counts to its new value when a balance changes. */
export function LiveAmount({ value, className, style }: { value: number; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(value)
  const still = useReducedMotion()
  useEffect(() => {
    if (from.current === value) return
    const start = from.current
    from.current = value
    const done = () => { if (ref.current) ref.current.textContent = inr(value) }
    if (still) return done()
    const run = animate(start, value, {
      duration: 0.9, ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => { if (ref.current) ref.current.textContent = inr(Math.round(v)) },
      onComplete: done,
    })
    return () => { run.stop(); done() }
  }, [value, still])
  return <span ref={ref} className={className} style={style}>{inr(from.current)}</span>
}

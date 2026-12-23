import { motion } from 'framer-motion'
import { useSnap } from '@/lib/data'
import { cx, inr } from '@/lib/format'
import { goalHue } from '@/lib/hues'

/** How the wallet is divided. The parts always add up to the balance. */
export function WalletSplit({ className }: { className?: string }) {
  const s = useSnap()
  const parts = [
    ...s.goals.filter((g) => g.saved_amount > 0).map((g) => ({ id: g.id, name: g.name, amount: g.saved_amount, color: goalHue(g) })),
    ...(s.wallet.unallocated > 0 ? [{ id: 'free', name: 'Unallocated', amount: s.wallet.unallocated, color: 'var(--control)' }] : []),
  ]
  if (!parts.length) return null
  return (
    <div className={className}>
      <div className="flex h-5 gap-1" role="img" aria-label={`Wallet split: ${parts.map((p) => `${p.name} ${inr(p.amount)}`).join(', ')}`}>
        {parts.map((p) => (
          <motion.span key={p.id} title={`${p.name}: ${inr(p.amount)}`} className="min-w-2 rounded-[4px] first:rounded-l-full last:rounded-r-full" style={{ background: p.color }}
            initial={false} animate={{ flexGrow: p.amount }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
        {parts.map((p) => (
          <li key={p.id} className="flex min-w-0 items-center gap-2"><span aria-hidden className={cx('size-3 shrink-0', p.id === 'free' ? 'rounded-full' : 'pocket-sm rounded-b-full')} style={{ background: p.color }} />
            <span className="truncate text-muted">{p.name}</span><span className="tnum font-semibold">{inr(p.amount)}</span></li>
        ))}
      </ul>
    </div>
  )
}

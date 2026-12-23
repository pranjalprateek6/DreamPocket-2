import { ArrowDownLeft, ArrowLeftRight, BadgePercent, Gift, Layers, RotateCcw, Sparkle, Store, Undo2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { GoalThumb, ObjectThumb } from '@/components/brand/Picture'
import { Badge, IconTile, type Tone } from '@/components/ui/States'
import { useSnap } from '@/lib/data'
import { cx, inr, num, relativeDay, time } from '@/lib/format'
import { objectFor } from '@/lib/objects'
import type { OfferCategory, Transaction, TxStatus, TxType } from '@/lib/types'

export const TX: Record<TxType, { label: string; icon: LucideIcon; sign: 1 | -1 | 0 }> = {
  deposit: { label: 'Simulated deposit', icon: ArrowDownLeft, sign: 1 },
  allocation: { label: 'Savings', icon: Layers, sign: 0 },
  reallocation: { label: 'Reallocation', icon: ArrowLeftRight, sign: 0 },
  payment: { label: 'Payment', icon: Store, sign: -1 },
  refund: { label: 'Refund', icon: RotateCcw, sign: 1 },
  cashback: { label: 'Cashback', icon: BadgePercent, sign: 1 },
  cashback_reversal: { label: 'Cashback returned', icon: Undo2, sign: -1 },
  reward: { label: 'Reward', icon: Gift, sign: 0 },
  subscription: { label: 'Membership', icon: Sparkle, sign: 0 },
}
export const STATUS: Record<TxStatus, { label: string; tone: Tone }> = {
  success: { label: 'Successful', tone: 'good' }, pending: { label: 'Pending', tone: 'warn' }, failed: { label: 'Failed', tone: 'bad' }, refunded: { label: 'Refunded', tone: 'plain' },
}

export function amountText(tx: Transaction): string {
  if (tx.type === 'reward') return tx.meta.coins ? `${num(tx.meta.coins).replace('-', '−')} coins` : 'Free'
  const settled = tx.status === 'success' || tx.status === 'refunded'
  const sign = settled ? TX[tx.type].sign : 0
  return `${sign > 0 ? '+' : sign < 0 ? '−' : ''}${inr(tx.amount)}`
}

/** Savings show their pocket, purchases show what the shop sells, and everything else gets a plain icon. */
function Art({ tx }: { tx: Transaction }) {
  const s = useSnap()
  const goal = tx.type === 'allocation' || tx.type === 'reallocation' ? s.goals.find((g) => g.id === (tx.to_goal_id ?? tx.goal_id)) : undefined
  if (goal) return <GoalThumb goal={goal} />
  if (tx.type === 'payment') return <ObjectThumb kind={objectFor((tx.meta.category ?? s.offers.find((o) => o.merchant === tx.merchant)?.category) as OfferCategory, tx.merchant ?? '')} />
  return <IconTile icon={TX[tx.type].icon} good={TX[tx.type].sign > 0 && tx.status === 'success'} />
}

export function TransactionRow({ tx, to, onOpen, showDate, pocket }: { tx: Transaction; to?: string; onOpen?: () => void; showDate?: boolean; pocket?: string }) {
  const { label, sign } = TX[tx.type]
  const row: ReactNode = <>
    <Art tx={tx} />
    <span className="min-w-0 flex-1 text-left">
      <span className="line-clamp-2 font-semibold">{tx.description}</span>
      <span className="block text-sm text-muted">{showDate ? relativeDay(tx.created_at) : `${label}, ${time(tx.created_at)}`}{pocket && !tx.description.includes(pocket) && `, ${pocket}`}</span>
    </span>
    <span className="flex shrink-0 flex-col items-end gap-1">
      <span className={cx('tnum text-lg font-semibold', tx.status === 'failed' && 'text-muted line-through', sign > 0 && tx.status === 'success' && 'text-accent-text')}>{amountText(tx)}</span>
      {tx.status !== 'success' ? <Badge tone={STATUS[tx.status].tone}>{STATUS[tx.status].label}</Badge> : !showDate && <span className="text-sm text-muted">Successful</span>}
    </span>
  </>
  const cls = 'row-link flex w-full items-center gap-4 py-4'
  return to ? <Link to={to} className={cls}>{row}</Link> : <button type="button" onClick={onOpen} className={cls}>{row}</button>
}

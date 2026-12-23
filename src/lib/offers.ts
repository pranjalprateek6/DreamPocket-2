import { inr } from './format'
import type { Offer, Snapshot } from './types'

export const OFFER_CATEGORIES = ['Electronics', 'Fashion', 'Food', 'Gaming', 'Travel', 'Shopping'] as const
export const isLive = (o: Offer) => o.active && Date.parse(o.expires_at) > Date.now()
export const benefitLabel = (o: Offer) => (o.kind === 'cashback_flat' ? inr(o.flat_amount) : `${o.percent}%`)
export const benefitKind = (o: Offer) => (o.kind === 'discount_percent' ? 'Demo discount' : 'Demo cashback')

/** A pending payment holds a use of its offer until it settles. */
export function offerUses(s: Snapshot, o: Offer) {
  return s.transactions.filter((t) => t.type === 'payment' && (t.status === 'success' || t.status === 'pending') && t.meta.offer_id === o.id).length
}

/** Preview of what an offer adds to a bill. The database recalculates this when the payment is made. */
export function quote(s: Snapshot, o: Offer | undefined, bill: number, plus: boolean): { cashback: number; discount: number; reason: string } {
  const none = (reason: string) => ({ cashback: 0, discount: 0, reason })
  if (!o) return none('')
  if (!isLive(o)) return none('This offer has ended.')
  if (o.plus_only && !plus) return none('This offer is for Plus members.')
  if (!s.activations.includes(o.id)) return none('Activate this offer first.')
  const used = offerUses(s, o)
  if (used >= o.uses_per_user) return none(`You have used this offer ${used} times, which is the limit.`)
  if (bill < o.min_spend) return none(`Spend at least ${inr(o.min_spend)} to qualify.`)
  let v = o.kind === 'cashback_flat' ? o.flat_amount : Math.round(bill * o.percent) / 100
  if (o.max_benefit > 0) v = Math.min(v, o.max_benefit)
  return { cashback: o.kind === 'discount_percent' ? 0 : v, discount: o.kind === 'discount_percent' ? v : 0, reason: '' }
}

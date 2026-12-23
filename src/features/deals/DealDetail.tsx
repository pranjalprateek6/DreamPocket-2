import { Check, Lock, SearchX } from 'lucide-react'
import { useParams } from 'react-router'
import { Picture } from '@/components/brand/Picture'
import { List, PageHeader, Rows, Section } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Badge, EmptyState } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { fullDate, inr, plural } from '@/lib/format'
import { isPlus } from '@/lib/goals'
import { objectFor } from '@/lib/objects'
import { benefitKind, benefitLabel, isLive, offerUses } from '@/lib/offers'
import { CashbackRow } from './Cashback'

export function DealDetail() {
  const { id } = useParams()
  const s = useSnap()
  const o = s.offers.find((x) => x.id === id)
  const activate = useAction('activate_offer', { success: 'Offer activated', toastError: true })
  if (!o) return <><PageHeader title="Deal" back="/deals" /><EmptyState icon={SearchX} title="This deal is not available" body="It may have been removed." action={<ButtonLink to="/deals">See all deals</ButtonLink>} /></>
  const on = s.activations.includes(o.id)
  const live = isLive(o)
  const used = offerUses(s, o)
  const bonus = s.rewards.find((r) => r.id === o.bonus_reward_id)
  const history = s.cashback.filter((c) => c.offer_id === o.id)
  return (
    <>
      <PageHeader title={o.merchant} back="/deals" sub={o.category} action={on ? <Badge tone="good"><Check className="size-3.5" strokeWidth={2.6} aria-hidden />Active</Badge> : undefined} />
      <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[27rem_1fr] lg:gap-20">
        <Picture kind={objectFor(o.category, o.merchant)} className="aspect-square w-full rounded-3xl md:aspect-[4/5]" />
        <div className="min-w-0 space-y-14">
          <div>
            <p className="display text-[clamp(3.5rem,16vw,6rem)]">{benefitLabel(o)}</p>
            <p className="title mt-2 text-2xl">{benefitKind(o)}</p>
            <p className="mt-6 text-lg font-semibold">{o.title}</p>
            <p className="mt-1 max-w-[56ch] text-muted">{o.description}</p>
            <div className="mt-7">
              {!live ? <p className="font-semibold text-warn">This offer has ended.</p>
                : on ? <ButtonLink size="lg" to={`/pay?merchant=${encodeURIComponent(o.merchant)}`}>Simulate a purchase</ButtonLink>
                  : o.plus_only && !isPlus(s) ? <ButtonLink size="lg" to="/plus" icon={<Lock className="size-4.5" aria-hidden />}>Unlock with Plus</ButtonLink>
                    : <Button size="lg" busy={activate.busy} onClick={() => activate.run({ p_offer: o.id })}>Activate offer</Button>}
            </div>
            <p className="mt-5 text-sm text-muted">Illustrative offer, not a partnership with {o.merchant}. Cashback is simulated.</p>
          </div>
          <Section title="Eligibility">
            <Rows className="border-y border-line" items={[
              ['Minimum spend', o.min_spend > 0 ? inr(o.min_spend) : 'None'],
              [o.kind === 'discount_percent' ? 'Most you can save' : 'Most you can earn', o.kind === 'cashback_flat' ? inr(o.flat_amount) : o.max_benefit > 0 ? inr(o.max_benefit) : 'No cap'],
              ['Uses', `${used} of ${o.uses_per_user} used`], ['Available to', o.plus_only ? 'Plus members' : 'Everyone'], ['Ends', fullDate(o.expires_at)],
              ...(bonus ? [['First purchase bonus', `${bonus.name}, ${bonus.value_label}`] as [string, string]] : []),
              ...(o.kind !== 'discount_percent' ? [['Confirmation', `About ${plural(s.settings.cashback_confirm_hours, 'hour')} after you pay`] as [string, string]] : []),
            ]} />
            <p className="mt-4 text-muted">Refunded purchases do not earn cashback. Confirmed cashback is added to Unallocated.</p>
          </Section>
          {history.length > 0 && <Section title="Your cashback" to="/cashback"><List>{history.map((c) => <CashbackRow key={c.id} c={c} />)}</List></Section>}
        </div>
      </div>
    </>
  )
}

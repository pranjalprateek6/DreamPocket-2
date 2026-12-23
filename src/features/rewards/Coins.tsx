import { useState } from 'react'
import { Coins as Points } from '@/components/brand/Logo'
import { Picture } from '@/components/brand/Picture'
import { List, PageHeader, Rows, Section } from '@/components/layout/Page'
import { ButtonLink } from '@/components/ui/Button'
import { Chips } from '@/components/ui/Field'
import { useSnap } from '@/lib/data'
import { cx, dateTime, num } from '@/lib/format'
import { planOf } from '@/lib/goals'

export function Coins() {
  const s = useSnap()
  const [show, setShow] = useState<'All' | 'Earned' | 'Redeemed'>('All')
  const earned = s.coin_entries.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0)
  const used = -s.coin_entries.filter((e) => e.amount < 0).reduce((n, e) => n + e.amount, 0)
  const list = s.coin_entries.filter((e) => show === 'All' || (show === 'Earned') === e.amount > 0)
  const mult = planOf(s).coin_multiplier
  return (
    <>
      <PageHeader title="DreamCoins" back="/home" sub="Promotional points for good saving habits. They are not money and cannot be withdrawn." />
      <div className="mb-14 grid items-center gap-8 sm:grid-cols-[16rem_1fr] sm:gap-12 lg:mb-20 lg:grid-cols-[21rem_1fr] lg:gap-20">
        <Picture kind="coins" className="aspect-square w-full rounded-3xl sm:aspect-[4/5]" />
        <div>
          <p className="display tnum text-[clamp(4rem,18vw,7rem)]">{num(s.coins)}</p>
          <p className="mt-3 text-lg">Current balance</p>
          <Rows className="mt-7 max-w-md border-y border-line" items={[['Points earned', num(earned)], ['Redeemed or returned', num(used)]]} />
          <ButtonLink to="/rewards" size="lg" className="mt-7">Redeem for a voucher</ButtonLink>
        </div>
      </div>
      <div className="grid gap-14 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <Section title="Points history" className="min-w-0">
          <Chips label="Filter points" options={['All', 'Earned', 'Redeemed'] as const} value={show} onChange={setShow} />
          <List className="mt-5">
            {list.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0"><p className="font-semibold">{e.description}</p><p className="text-sm text-muted">{dateTime(e.created_at)}</p></div>
                <Points className={cx('shrink-0 text-lg', e.amount < 0 && 'text-muted')}>{e.amount > 0 ? '+' : '−'}{num(Math.abs(e.amount))}</Points>
              </div>
            ))}
            {!list.length && <p className="py-6 text-muted">Nothing here yet.</p>}
          </List>
        </Section>
        <Section title="Ways to earn">
          <Rows className="border-y border-line" items={[
            ...s.milestone_rules.filter((r) => r.enabled).map((r) => [`Reach ${r.percent}% of a goal`, `${num(r.coins)}`] as [string, string]),
            [`Every ${s.settings.streak_bonus_days} saving days in a row`, num(s.settings.streak_bonus_coins)],
            ['Each ₹100 spent in a demo payment', num(s.settings.purchase_coins_per_100)],
            ['Activate a new offer', num(s.settings.offer_activation_coins)],
            ['Finish a challenge', `Up to ${num(Math.max(0, ...s.challenges.filter((c) => c.active).map((c) => c.reward_coins)))}`],
          ]} />
          <p className="mt-4 text-muted">{mult > 1 ? `Your plan multiplies savings and purchase points by ${mult}.` : `Plus members earn ${s.plans.find((p) => p.code === 'plus')?.coin_multiplier}x on savings and purchases.`}</p>
        </Section>
      </div>
    </>
  )
}

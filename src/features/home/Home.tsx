import { CalendarSync, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '@/components/brand/Logo'
import { Picture, TallPicture } from '@/components/brand/Picture'
import { BellLink } from '@/components/layout/AppShell'
import { Avatar } from '@/components/layout/Avatar'
import { List, Section } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { LiveAmount } from '@/components/ui/Progress'
import { Badge, Nothing } from '@/components/ui/States'
import { Ticket } from '@/components/ui/Ticket'
import { useSnap } from '@/lib/data'
import { addDays, cx, dayKey, inr, num, plural, todayKey } from '@/lib/format'
import { isOpen, isPlus } from '@/lib/goals'
import { objectFor } from '@/lib/objects'
import { benefitLabel, isLive } from '@/lib/offers'
import type { Reward } from '@/lib/types'
import { ChallengeCard } from '../challenges/ChallengeCard'
import { TransactionRow } from '../history/TransactionRow'
import { PocketCard, UnallocatedPocket } from '../pockets/PocketCard'
import { AddMoneySheet, AddSavingsSheet, AutoSaveSheet } from './MoneySheets'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function Home() {
  const s = useSnap()
  const [sheet, setSheet] = useState<'add' | 'auto' | 'move' | null>(null)
  const close = () => setSheet(null)
  const open = s.goals.filter(isOpen)
  const auto = s.auto_rules.some((r) => r.active)
  const weekly = s.challenges.find((c) => c.slug === 'weekly-500' && c.active) ?? s.challenges.find((c) => c.kind === 'weekly_amount' && c.active)
  const deals = s.offers.filter((o) => isLive(o) && (!o.plus_only || isPlus(s))).slice(0, 4)
  const recent = s.transactions.slice(0, 5)
  const balance = inr(s.wallet.balance)

  return (
    <>
      <div className="mb-7 flex items-center justify-between lg:hidden">
        <Wordmark className="text-xl" />
        <div className="-mr-1 flex items-center gap-0.5">
          <BellLink />
          <Link to="/profile" aria-label="Your profile" className="grid size-11 place-items-center rounded-full"><Avatar name={s.profile.full_name} src={s.profile.avatar_url} className="size-9" /></Link>
        </div>
      </div>

      <section aria-label="Wallet" className="lg:flex lg:items-end lg:justify-between lg:gap-10">
        <div className="@container min-w-0 flex-1">
          <h1 className="title text-xl text-muted lg:text-2xl">{greeting()}, {s.profile.full_name.split(' ')[0]}</h1>
          {/* Sized by how many characters there are, so a crore still fits on one line of a phone. */}
          <LiveAmount value={s.wallet.balance} style={{ fontSize: `clamp(2.5rem, ${Math.round(148 / balance.length)}cqi, 7rem)` }} className="display tnum mt-4 -ml-[0.04em] block whitespace-nowrap lg:mt-3" />
          <div className="mt-3 flex items-center gap-2.5"><h2 className="font-medium">Total Wallet Balance</h2><Badge>Demo balance</Badge></div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 lg:mt-0 lg:flex">
          <Button size="lg" icon={<Plus className="size-5" strokeWidth={2.4} aria-hidden />} onClick={() => setSheet('add')}>Add Money</Button>
          <Button size="lg" variant="secondary" icon={<CalendarSync className="size-5" aria-hidden />} onClick={() => setSheet('auto')}>Auto Save{' '}{auto && <span className="text-accent-text">On</span>}</Button>
        </div>
      </section>

      <Section title="Savings pockets" to={open.length ? '/pockets' : undefined} className="mt-10 lg:mt-12">
        {open.length > 0 ? (
          <div className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:mx-0 md:grid md:snap-none md:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] md:gap-4 md:overflow-visible md:px-0 lg:gap-5">
            {open.map((g) => <PocketCard key={g.id} goal={g} rise className="w-[66vw] max-w-72 shrink-0 snap-start md:w-auto md:max-w-none" />)}
            <UnallocatedPocket onMove={() => setSheet('move')} className="w-[66vw] max-w-72 shrink-0 snap-start md:w-auto md:max-w-none" />
          </div>
        ) : (
          <div className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
            <div aria-hidden className="order-last grid grid-cols-3 gap-3 md:order-none">{(['console', 'coast', 'laptop'] as const).map((k) => <Picture key={k} kind={k} percent={0} className="pocket-md aspect-[2/3]" />)}</div>
            <div><h3 className="title text-3xl">Start your first pocket</h3><p className="mt-2 max-w-[42ch] text-muted">Name what you are saving for, set a target and put some of your balance aside. The picture fills in as you save.</p>
              <ButtonLink to="/pockets/new" size="lg" className="mt-6" icon={<Plus className="size-5" aria-hidden />}>Create a pocket</ButtonLink></div>
          </div>
        )}
      </Section>

      <Loyalty />

      {deals.length > 0 && (
        <Section title="Recommended deals" to="/deals" className="mt-14 lg:mt-20">
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 lg:grid-cols-4 lg:gap-x-5">
            {deals.map((o) => (
              <Link key={o.id} to={`/deals/${o.id}`} className="block rounded-2xl outline-offset-4">
                <Picture kind={objectFor(o.category, o.merchant)} className="aspect-square rounded-2xl" />
                <span className="title mt-3 block text-lg">{o.merchant}</span><span className="mt-0.5 block text-muted">{o.title}</span>
                <span className="sr-only">{benefitLabel(o)}</span>
              </Link>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted">Illustrative offers. DreamPocket has no partnership with these brands.</p>
        </Section>
      )}

      <div className="mt-14 grid gap-14 lg:mt-20 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
        <Section title="Recent transactions" to={recent.length ? '/history' : undefined}>
          {recent.length ? <List>{recent.map((t) => <TransactionRow key={t.id} tx={t} to={`/history?tx=${t.id}`} showDate />)}</List>
            : <Nothing>Money you add, save and spend will be listed here.</Nothing>}
        </Section>
        {weekly && <Section title="Weekly challenge" to="/challenges"><ChallengeCard challenge={weekly} /></Section>}
      </div>

      <AddMoneySheet open={sheet === 'add'} onClose={close} />
      <AutoSaveSheet open={sheet === 'auto'} onClose={close} />
      <AddSavingsSheet goal={null} open={sheet === 'move'} onClose={close} />
    </>
  )
}

/** What saving has earned: points, the streak behind them, and the vouchers waiting. */
function Loyalty() {
  const s = useSnap()
  const claimable = s.redemptions.filter((r) => r.status === 'available').map((r) => s.rewards.find((x) => x.id === r.reward_id)).filter((r): r is Reward => !!r)
  const catalogue = s.rewards.filter((r) => r.active && r.unlock === 'coins' && !r.plus_only).sort((a, b) => a.coin_cost - b.coin_cost)
  const shown = (claimable.length ? claimable : catalogue).slice(0, 2)
  const savedOn = new Set(s.transactions.filter((t) => t.type === 'allocation' && t.status === 'success').map((t) => dayKey(t.created_at)))
  const week = Array.from({ length: 7 }, (_, i) => addDays(todayKey(), i - 6))
  return (
    <div className="mt-14 grid grid-cols-2 gap-3 lg:mt-20 lg:grid-cols-[1fr_1fr_2fr] lg:gap-5">
      <Link to="/coins" className="relative block aspect-[5/7] overflow-hidden rounded-3xl outline-offset-4 lg:aspect-auto lg:min-h-88">
        <TallPicture kind="coins" foot className="absolute inset-0" />
        <span className="relative block p-4 text-white sm:p-5"><span className="display tnum block text-[2.5rem] sm:text-5xl">{num(s.coins)}</span>{' '}<span className="mt-1.5 block font-medium">DreamCoins</span></span>
      </Link>
      <Link to="/challenges" className="panel flex aspect-[5/7] flex-col justify-between p-4 outline-offset-4 transition-colors duration-150 hover:bg-lift sm:p-5 lg:aspect-auto lg:min-h-88">
        <span><span className="display tnum block text-[2.5rem] sm:text-5xl">{s.streak}<span className="text-2xl sm:text-3xl">{s.streak === 1 ? ' day' : ' days'}</span></span><span className="mt-1.5 block font-medium">Saving streak</span></span>
        <span role="img" aria-label={`Saved on ${week.filter((d) => savedOn.has(d)).length} of the last 7 days`} className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {week.map((d) => <span key={d} className={cx('pocket-sm h-9 rounded-b-full sm:h-11', savedOn.has(d) ? 'bg-accent-mark' : d === todayKey() ? 'border-2 border-dashed border-accent-mark' : 'bg-track')} />)}
        </span>
      </Link>
      <Link to="/rewards" className="col-span-2 flex flex-col rounded-3xl pt-9 outline-offset-4 lg:col-span-1 lg:pt-0 lg:pl-6">
        <span className="title block text-2xl">{claimable.length ? `${plural(claimable.length, 'reward')} to claim` : 'Spend your DreamCoins'}</span>
        <span className="mt-1 mb-4 block text-muted lg:mb-5">{claimable.length ? 'Unlocked by reaching your milestones.' : 'Trade points for demo vouchers.'}</span>
        <span className="grid flex-1 gap-3 lg:gap-4">
          {shown.map((r) => (
            <Ticket key={r.id} kind={objectFor(r.category, r.name + r.merchant)} className="min-h-24">
              <span className="flex h-full flex-col justify-center px-6 py-4"><span className="title block text-2xl">{r.value_label}</span>{' '}<span className="mt-1 block text-muted">{r.name}{!claimable.length && `, ${num(r.coin_cost)} coins`}</span></span>
            </Ticket>
          ))}
        </span>
      </Link>
    </div>
  )
}

import { ChartNoAxesColumn } from 'lucide-react'
import { Link } from 'react-router'
import { GoalThumb, Picture } from '@/components/brand/Picture'
import { List, PageHeader, Section } from '@/components/layout/Page'
import { ButtonLink } from '@/components/ui/Button'
import { BarChart, LineChart } from '@/components/ui/Charts'
import { Badge, EmptyState } from '@/components/ui/States'
import { useSnap } from '@/lib/data'
import { addDays, dayKey, fullDate, inr, plural, todayKey } from '@/lib/format'
import { isOpen, isPlus, percent, remaining, weeklyPace } from '@/lib/goals'
import { projection, savingEntries, walletOverTime, weeklySavings } from '@/lib/insights'

export function Insights() {
  const s = useSnap()
  const plus = isPlus(s)
  const since = addDays(todayKey(), -30)
  const saved30 = savingEntries(s).filter((e) => dayKey(e.created_at) > since).reduce((n, e) => n + e.amount, 0)
  const spent30 = s.transactions.filter((t) => t.type === 'payment' && t.status === 'success' && dayKey(t.created_at) > since).reduce((n, t) => n + t.amount, 0)
  const cashback = s.cashback.filter((c) => c.status === 'confirmed').reduce((n, c) => n + c.amount, 0)
  const weeks = weeklySavings(s)
  const line = walletOverTime(s)
  const open = s.goals.filter(isOpen)
  if (!s.entries.length) return <><PageHeader title="Insights" back="/home" /><EmptyState icon={ChartNoAxesColumn} title="Nothing to show yet" body="Add demo money and start saving. Your trends will build up here." action={<ButtonLink to="/home">Go to Home</ButtonLink>} /></>
  return (
    <>
      <PageHeader title="Insights" back="/home" sub="How your saving is going, from your own simulated activity." />
      <dl className="mb-14 grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 lg:mb-20">
        {[['Saved in 30 days', inr(saved30)], ['Spent in 30 days', inr(spent30)], ['Cashback confirmed', inr(cashback)], ['Saving streak', plural(s.streak, 'day')]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end"><dt className="mt-2 text-muted">{k}</dt><dd className="display tnum text-[clamp(1.75rem,7.6vw,2.25rem)] whitespace-nowrap">{v}</dd></div>
        ))}
      </dl>
      {!plus ? (
        <div className="grid items-center gap-8 border-t border-line pt-10 md:grid-cols-[18rem_1fr] md:gap-14">
          <Picture kind="orbit" percent={50} className="aspect-square w-full rounded-3xl md:aspect-[4/5]" />
          <div><h2 className="title text-3xl">Advanced insights are part of Plus</h2>
          <p className="mt-3 max-w-[52ch] text-lg text-muted">See your savings week by week, your wallet balance over time, and the date each pocket will be ready at your current pace.</p>
          <ButtonLink to="/plus" size="lg" className="mt-7">See Plus</ButtonLink></div>
        </div>
      ) : (
        <div className="space-y-14 lg:space-y-20">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="min-w-0"><BarChart title="Net savings per week, last 8 weeks" points={weeks} labels={weeks.map((w, i) => (i % 2 === 0 ? w.short : ''))} /></div>
            <div className="min-w-0"><LineChart title="Wallet balance" points={line} height={190} /></div>
          </div>
          <Section title="When each pocket will be ready">
            {open.length ? <List>
              {open.map((g) => {
                const p = projection(s, g)
                const done = remaining(g) === 0
                return (
                  <Link key={g.id} to={`/pockets/${g.id}`} className="row-link flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                    <GoalThumb goal={g} />
                    <span className="min-w-0 flex-1"><span className="block text-lg font-semibold">{g.name}</span><span className="block text-sm text-muted">{percent(g)}% of {inr(g.target_amount)}, due {fullDate(g.target_date)}</span></span>
                    <span className="flex items-center gap-3 text-right">
                      <span><span className="block font-semibold">{done ? 'Fully funded' : p.date ? fullDate(p.date) : 'No recent saving'}</span><span className="block text-sm text-muted">{done ? '' : `${inr(p.perMonth)} in 30 days, needs ${inr(weeklyPace(g))} a week`}</span></span>
                      <Badge tone={done || p.onTrack ? 'good' : 'warn'}>{done ? 'Ready' : p.onTrack ? 'On track' : 'Behind'}</Badge>
                    </span>
                  </Link>
                )
              })}
            </List> : <p className="text-muted">Create a pocket to see its projection.</p>}
            <p className="mt-3 text-sm text-muted">Projections assume you keep saving at your average for the last 30 days.</p>
          </Section>
        </div>
      )}
    </>
  )
}

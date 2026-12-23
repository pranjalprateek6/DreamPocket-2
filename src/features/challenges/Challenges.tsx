import { Target } from 'lucide-react'
import { PageHeader, Section } from '@/components/layout/Page'
import { EmptyState } from '@/components/ui/States'
import { useSnap } from '@/lib/data'
import { addDays, cx, dayKey, plural, todayKey } from '@/lib/format'
import type { Challenge } from '@/lib/types'
import { ChallengeCard } from './ChallengeCard'

const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow', timeZone: 'UTC' })

export function Challenges() {
  const s = useSnap()
  const state = (c: Challenge) => s.user_challenges.find((x) => x.challenge_id === c.id)?.status
  const active = s.challenges.filter((c) => state(c) === 'active')
  const open = s.challenges.filter((c) => c.active && (!state(c) || state(c) === 'expired'))
  const done = s.challenges.filter((c) => state(c) === 'completed')
  const savedOn = new Set(s.transactions.filter((t) => t.type === 'allocation' && t.status === 'success').map((t) => dayKey(t.created_at)))
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayKey(), i - 13))
  const today = savedOn.has(todayKey())
  const grid = (list: Challenge[]) => <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">{list.map((c) => <ChallengeCard key={c.id} challenge={c} />)}</div>
  return (
    <>
      <PageHeader title="Challenges" back="/home" sub="Small commitments that build a saving habit. Finish one to earn DreamCoins." />
      <section aria-label="Saving streak" className="mb-14 grid items-end gap-8 lg:mb-20 lg:grid-cols-[auto_1fr] lg:gap-20">
        <div><p className="display text-[clamp(4rem,20vw,7rem)]">{plural(s.streak, 'day')}</p>
          <p className="mt-3 text-lg">Saving streak. <span className="text-muted">{today ? 'Today is done.' : s.streak ? 'Save today to keep it.' : 'Save today to start one.'}</span></p></div>
        <div className="grid grid-cols-7 gap-x-1.5 gap-y-4 lg:grid-cols-14 lg:gap-x-2" role="img" aria-label={`Saved on ${plural(days.filter((d) => savedOn.has(d)).length, 'day')} of the last 14`}>
          {days.map((d) => (
            <span key={d} className="text-center text-sm">
              <span className="mb-1.5 block text-muted">{weekday.format(new Date(`${d}T00:00:00Z`))}</span>
              <span className={cx('pocket-sm tnum grid h-14 place-items-center rounded-b-full font-semibold', savedOn.has(d) ? 'bg-accent text-accent-ink' : d === todayKey() ? 'border-2 border-dashed border-accent-mark' : 'bg-raised text-muted')}>{Number(d.slice(8))}</span>
            </span>
          ))}
        </div>
      </section>
      <div className="space-y-14">
        {active.length > 0 && <Section title="In progress">{grid(active)}</Section>}
        <Section title="Start a challenge">{open.length ? grid(open) : <EmptyState icon={Target} title="You have joined them all" body="New challenges will show up here." />}</Section>
        {done.length > 0 && <Section title="Completed">{grid(done)}</Section>}
      </div>
    </>
  )
}

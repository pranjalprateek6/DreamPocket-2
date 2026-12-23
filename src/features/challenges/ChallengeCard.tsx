import { Check, Lock } from 'lucide-react'
import { Coins } from '@/components/brand/Logo'
import { Card } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { ProgressBar } from '@/components/ui/Progress'
import { Badge } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { dayKey, daysBetween, daysLeft, fullDate, inr, num, plural, todayKey } from '@/lib/format'
import { isPlus } from '@/lib/goals'
import type { Challenge, Snapshot, UserChallenge } from '@/lib/types'

export function progressText(c: Challenge, n: number) {
  switch (c.kind) {
    case 'goal_percent': return `${n}% of ${c.target}%`
    case 'weekly_amount': return `${n} of ${plural(c.target, 'week')}`
    case 'complete_goal': return `${n} of ${plural(c.target, 'goal')}`
    case 'goal_count': return `${n} of ${plural(c.target, 'pocket')}`
    default: return `${n} of ${plural(c.target, 'day')}`
  }
}

/** Net savings in the challenge's current week. Weeks run from the day you joined, as they do in the database. */
function thisWeek(s: Snapshot, uc: UserChallenge) {
  const joined = dayKey(uc.joined_at)
  const week = Math.floor(daysBetween(joined, todayKey()) / 7)
  const saving = new Set(s.transactions.filter((t) => (t.type === 'allocation' || t.type === 'reallocation') && t.meta.reason !== 'archive').map((t) => t.id))
  return s.entries
    .filter((e) => e.goal_id && saving.has(e.transaction_id) && Math.floor(daysBetween(joined, dayKey(e.created_at)) / 7) === week)
    .reduce((n, e) => n + e.amount, 0)
}

export function ChallengeCard({ challenge: c }: { challenge: Challenge }) {
  const s = useSnap()
  const uc = s.user_challenges.find((x) => x.challenge_id === c.id)
  const join = useAction('join_challenge', { success: 'Challenge started', toastError: true })
  const locked = c.plus_only && !isPlus(s)
  const active = uc?.status === 'active'
  const done = uc?.status === 'completed'
  const saved = active && c.kind === 'weekly_amount' ? thisWeek(s, uc) : null
  const reward = done ? uc.coins_awarded : c.reward_coins
  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="title text-xl">{c.title}</h3>
        {done ? <Badge tone="good"><Check className="size-3.5" aria-hidden />Completed</Badge> : uc?.status === 'expired' ? <Badge>Not completed</Badge> : active ? <Badge>{daysLeft(uc.deadline)}</Badge> : c.plus_only && <Badge>Plus</Badge>}
      </div>
      <p className="mt-1.5 text-muted">{c.description}</p>
      {(active || done) && (
        <>
          <ProgressBar className="mt-6" value={(uc.progress / c.target) * 100} steps={c.kind === 'goal_percent' ? 1 : c.target} label={`${c.title} progress`} />
          <div className="mt-2.5 flex justify-between gap-3 text-sm text-muted"><span>{progressText(c, uc.progress)}</span>
            {saved !== null && <span>{saved >= c.min_amount ? 'This week is done' : `${inr(Math.max(0, saved))} of ${inr(c.min_amount)} this week`}</span>}
            {done && uc.completed_at && <span>{fullDate(uc.completed_at)}</span>}
          </div>
        </>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
        <Coins>{num(reward)} DreamCoins{done && ' earned'}</Coins>
        {!active && !done && (locked
          ? <ButtonLink to="/plus" size="sm" variant="secondary" icon={<Lock className="size-3.5" aria-hidden />}>Unlock with Plus</ButtonLink>
          : <Button size="sm" variant="secondary" busy={join.busy} onClick={() => join.run({ p_challenge: c.id })}>{uc ? 'Try again' : 'Start'}</Button>)}
        {!active && !done && !locked && <span className="order-first sr-only">{plural(c.duration_days, 'day')} to complete</span>}
      </div>
    </Card>
  )
}

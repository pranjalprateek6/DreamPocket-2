import { Archive, ArchiveRestore, ArrowLeftRight, Check, CircleCheckBig, Pause, Pencil, Play, Plus, Store } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { GoalPicture, headInk, ObjectThumb } from '@/components/brand/Picture'
import { List, PageHeader, Rows, Section } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { LineChart } from '@/components/ui/Charts'
import { LiveAmount } from '@/components/ui/Progress'
import { Confirm } from '@/components/ui/Sheet'
import { Badge, EmptyState, Nothing } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { cx, dateTime, dayKey, fullDate, inr, num, signed } from '@/lib/format'
import { percent, remaining, weeklyPace } from '@/lib/goals'
import { goalHue } from '@/lib/hues'
import { objectFor } from '@/lib/objects'
import type { Goal, GoalStatus } from '@/lib/types'
import { AddSavingsSheet, MoveSheet } from '../home/MoneySheets'
import { STATUS_LABEL } from './PocketCard'

export function PocketDetail() {
  const { id } = useParams()
  const goal = useSnap().goals.find((g) => g.id === id)
  if (!goal) return <><PageHeader title="Pocket" back="/pockets" /><EmptyState icon={Archive} title="This pocket does not exist" body="It may belong to another account, or the demo was reset." action={<ButtonLink to="/pockets">See your pockets</ButtonLink>} /></>
  return <Detail key={goal.id} goal={goal} />
}

function Detail({ goal }: { goal: Goal }) {
  const s = useSnap()
  const [sheet, setSheet] = useState<'add' | 'move' | null>(null)
  const [confirm, setConfirm] = useState<GoalStatus | null>(null)
  const status = useAction('set_goal_status')
  const setTo = async (to: GoalStatus) => { if (await status.run({ p_goal: goal.id, p_status: to })) setConfirm(null) }
  const p = percent(goal)
  const full = remaining(goal) === 0
  const active = goal.status === 'active'

  const entries = s.entries.filter((e) => e.goal_id === goal.id)
  const byDay = new Map<string, number>()
  for (const e of [...entries].reverse()) byDay.set(dayKey(e.created_at), e.balance_after)
  const points = [...byDay].map(([day, value]) => ({ x: day, label: fullDate(day), value }))
  const claims = s.milestone_claims.filter((c) => c.goal_id === goal.id)
  const rules = s.milestone_rules.filter((r) => r.enabled || claims.some((c) => c.percent === r.percent))
  const vouchers = s.redemptions.filter((r) => r.goal_id === goal.id)

  const confirmCopy = confirm === 'archived'
    ? { title: `Archive ${goal.name}?`, body: goal.saved_amount > 0 ? `${inr(goal.saved_amount)} goes back to Unallocated. You can restore the pocket later, but it will be empty.` : 'You can restore it later.', action: 'Archive' }
    : full || claims.some((c) => c.percent === 100)
      ? { title: `Complete ${goal.name}?`, body: 'It moves to Completed and frees up a pocket on your plan. The money stays in it until you spend or move it.', action: 'Complete goal' }
      : { title: 'Complete this goal early?', body: `${goal.name} is ${inr(remaining(goal))} short of its target. You can still complete it, but the 100% reward will not be issued.`, action: 'Complete early' }

  return (
    <>
      <PageHeader title={goal.name} back="/pockets" action={<Badge tone={goal.status === 'completed' ? 'good' : goal.status === 'paused' ? 'warn' : 'plain'}>{STATUS_LABEL[goal.status]}</Badge>} />
      <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:grid-cols-[26rem_1fr] lg:gap-20">
        <div className="md:sticky md:top-6 md:self-start lg:top-24">
          <div className="relative">
            <GoalPicture goal={goal} rise gauge={false} marks={rules.map((r) => r.percent)} className="pocket-lg aspect-[4/5] w-full" />
            <p className={cx('absolute inset-x-6 top-5', headInk(goal.cover, p, goal.cover_image))}>
              <span className="display tnum block text-[clamp(3.5rem,18vw,5.5rem)] md:text-[clamp(3.5rem,8vw,5.5rem)]">{p}%</span><span className="text-lg font-medium">of the way there</span>
            </p>
          </div>
        </div>

        <div className="min-w-0 space-y-14">
          <div>
            <Rows className="border-y border-line" items={[
              ['Saved', <LiveAmount key="s" value={goal.saved_amount} />], ['Target', inr(goal.target_amount)],
              ['Remaining', <LiveAmount key="r" value={remaining(goal)} />], ['Target date', fullDate(goal.target_date)],
            ]} />
            {active && !full && <p className="mt-5 text-lg">Save <span className="font-semibold">{inr(weeklyPace(goal))} a week</span> to get there on time.</p>}
            {active && full && <p className="title mt-5 text-xl">Fully funded. Complete it whenever you are ready.</p>}

            {goal.status === 'archived' ? (
              <div className="mt-6">
                <Button size="lg" busy={status.busy} icon={<ArchiveRestore className="size-5" aria-hidden />} onClick={() => setTo('active')}>Restore pocket</Button>
                {status.error && <p role="alert" className="mt-3 text-bad">{status.error.message} {status.error.code === 'GOAL_LIMIT' && <Link to="/plus" className="font-semibold text-accent-text underline">See Plus</Link>}</p>}
              </div>
            ) : (
              <div className="mt-6">
                <div className="grid grid-cols-2 gap-3">
                  {goal.status === 'completed'
                    ? <ButtonLink size="lg" to={`/pay?pocket=${goal.id}`} icon={<Store className="size-5" aria-hidden />}>Spend it</ButtonLink>
                    : goal.status === 'paused'
                      ? <Button size="lg" busy={status.busy} icon={<Play className="size-5" aria-hidden />} onClick={() => setTo('active')}>Resume Goal</Button>
                      : full ? <Button size="lg" icon={<Check className="size-5" aria-hidden />} onClick={() => setConfirm('completed')}>Complete Goal</Button>
                        : <Button size="lg" icon={<Plus className="size-5" aria-hidden />} onClick={() => setSheet('add')}>Add Savings</Button>}
                  <Button size="lg" variant="secondary" disabled={goal.saved_amount <= 0} icon={<ArrowLeftRight className="size-5" aria-hidden />} onClick={() => setSheet('move')}>Reallocate</Button>
                </div>
                <div className="mt-4 -ml-4 flex flex-wrap *:text-fg">
                  <ButtonLink size="sm" variant="quiet" to={`/pockets/${goal.id}/edit`} icon={<Pencil className="size-4" aria-hidden />}>Edit Goal</ButtonLink>
                  {active && <Button size="sm" variant="quiet" busy={status.busy} icon={<Pause className="size-4" aria-hidden />} onClick={() => setTo('paused')}>Pause Goal</Button>}
                  {goal.status !== 'completed' && !(active && full) && <Button size="sm" variant="quiet" icon={<CircleCheckBig className="size-4" aria-hidden />} onClick={() => setConfirm('completed')}>Complete Goal</Button>}
                  <Button size="sm" variant="quiet" icon={<Archive className="size-4" aria-hidden />} onClick={() => setConfirm('archived')}>Archive Goal</Button>
                </div>
                {status.error && !confirm && <p role="alert" className="mt-3 text-bad">{status.error.message}</p>}
              </div>
            )}
          </div>

          <Section title="Milestones">
            <ol className="divide-y divide-line border-y border-line">
              {rules.map((r) => {
                const claim = claims.find((c) => c.percent === r.percent)
                const need = Math.max(0, (goal.target_amount * r.percent) / 100 - goal.saved_amount)
                return (
                  <li key={r.percent} className="flex items-center gap-4 py-4">
                    <span className={cx('display tnum w-23 shrink-0 text-2xl', !claim && 'text-muted')}>{r.percent}%</span>
                    <div className="min-w-0 flex-1"><p className="font-semibold">{r.title}</p>
                      <p className="flex items-center gap-1 text-sm text-muted">{claim && <Check className="size-4 text-accent-text" strokeWidth={2.6} aria-hidden />}{claim ? `Reached ${fullDate(claim.created_at)}` : need > 0 ? `${inr(Math.ceil(need))} to go` : 'Counts on your next saving'}</p></div>
                    <p className={cx('tnum shrink-0 text-right text-sm', claim ? 'font-semibold' : 'text-muted')}>{num(claim?.coins ?? r.coins)} coins{!claim && r.grants_voucher && <span className="block">and a voucher</span>}</p>
                  </li>
                )
              })}
            </ol>
          </Section>

          <Section title="Earned rewards" to={vouchers.length ? '/rewards' : undefined}>
            {claims.length === 0 ? <Nothing>Reach {s.milestone_rules.find((r) => r.enabled)?.percent ?? 10}% to earn the first reward from this pocket.</Nothing> : (
              <List>
                <div className="flex items-center gap-4 py-4"><ObjectThumb kind="coins" /><p className="font-semibold">{num(claims.reduce((n, c) => n + c.coins, 0))} DreamCoins</p></div>
                {vouchers.map((v) => {
                  const r = s.rewards.find((x) => x.id === v.reward_id)
                  return <Link key={v.id} to="/rewards" className="row-link flex items-center gap-4 py-4"><ObjectThumb kind={objectFor(r?.category, `${r?.name}${r?.merchant}`)} />
                    <span className="flex-1"><span className="block font-semibold">{r?.name}</span><span className="block text-sm text-muted">{r?.value_label} at {r?.merchant}</span></span>{v.status === 'available' && <Badge tone="good">Claim</Badge>}</Link>
                })}
              </List>
            )}
          </Section>

          <Section title="Savings history">
            {entries.length === 0 ? <Nothing>Nothing saved here yet.</Nothing> : <>
              {points.length > 1 && <div className="mb-8"><LineChart title={`${goal.name} balance`} points={points} color={goalHue(goal)} height={170} /></div>}
              <List>
                {entries.slice(0, 30).map((e) => {
                  const tx = s.transactions.find((t) => t.id === e.transaction_id)
                  return (
                    <Link key={e.id} to={`/history?tx=${e.transaction_id}`} className="row-link flex items-center justify-between gap-4 py-4">
                      <span className="min-w-0"><span className="block truncate font-semibold">{tx?.description ?? 'Earlier transaction'}</span><span className="block text-sm text-muted">{dateTime(e.created_at)}</span></span>
                      <span className="tnum shrink-0 text-right"><span className={cx('block font-semibold', e.amount > 0 && 'text-accent-text')}>{signed(e.amount)}</span><span className="block text-sm text-muted">{inr(e.balance_after)}</span></span>
                    </Link>
                  )
                })}
              </List>
            </>}
          </Section>

          <Section title="About this goal">
            {goal.description && <p className="mb-5 max-w-[60ch] text-lg">{goal.description}</p>}
            <Rows className="border-y border-line" items={[['Category', goal.category], ['Created', fullDate(goal.created_at)], ...(goal.completed_at ? [['Completed', fullDate(goal.completed_at)] as [string, string]] : [])]} />
          </Section>
        </div>
      </div>
      <AddSavingsSheet goal={goal} open={sheet === 'add'} onClose={() => setSheet(null)} />
      <MoveSheet goal={goal} open={sheet === 'move'} onClose={() => setSheet(null)} />
      <Confirm open={!!confirm} onClose={() => { setConfirm(null); status.clearError() }} {...confirmCopy} busy={status.busy} error={status.error?.message} onConfirm={() => confirm && setTo(confirm)} />
    </>
  )
}

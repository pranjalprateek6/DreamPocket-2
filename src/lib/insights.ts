import { addDays, dayKey, daysBetween, fullDate, shortDate, todayKey } from './format'
import { remaining } from './goals'
import type { Goal, Snapshot } from './types'

const savingTypes = new Set(['allocation', 'reallocation'])

/** Net money moved into pockets, by entry. Archiving a pocket is not counted as withdrawing savings. */
export function savingEntries(s: Snapshot) {
  const tx = new Map(s.transactions.map((t) => [t.id, t]))
  return s.entries.filter((e) => {
    const t = tx.get(e.transaction_id)
    return e.goal_id && t && savingTypes.has(t.type) && t.meta.reason !== 'archive'
  })
}

export function weeklySavings(s: Snapshot, weeks = 8) {
  const start = addDays(todayKey(), -(weeks * 7 - 1))
  const totals = Array<number>(weeks).fill(0)
  for (const e of savingEntries(s)) {
    const i = Math.floor(daysBetween(start, dayKey(e.created_at)) / 7)
    if (i >= 0 && i < weeks) totals[i] += e.amount
  }
  return totals.map((value, i) => {
    const from = addDays(start, i * 7)
    return { x: from, label: `${shortDate(from)} to ${shortDate(addDays(from, 6))}`, short: shortDate(from), value }
  })
}

export function walletOverTime(s: Snapshot) {
  let balance = s.wallet.balance
  const byDay = new Map<string, number>()
  // Walk back from today's balance, so the line ends at the number shown on Home.
  for (const e of s.entries) {
    const day = dayKey(e.created_at)
    if (!byDay.has(day)) byDay.set(day, balance)
    balance = Math.round((balance - e.amount) * 100) / 100
  }
  const points = [...byDay].reverse().map(([x, value]) => ({ x, label: fullDate(x), value }))
  if (points.length && points.at(-1)!.x !== todayKey()) points.push({ x: todayKey(), label: 'Today', value: s.wallet.balance })
  return points
}

/** Projects the finish date from the last 30 days of net saving. Null when there is no recent pace to go on. */
export function projection(s: Snapshot, g: Goal) {
  const since = addDays(todayKey(), -30)
  const recent = savingEntries(s).filter((e) => e.goal_id === g.id && dayKey(e.created_at) > since).reduce((n, e) => n + e.amount, 0)
  if (recent <= 0) return { perMonth: 0, date: null, onTrack: false }
  const days = Math.ceil(remaining(g) / (recent / 30))
  const date = days > 36500 ? null : addDays(todayKey(), days)
  return { perMonth: recent, date, onTrack: !!date && date <= g.target_date }
}

export interface Badge { name: string; how: string; earned: boolean; plus?: boolean }
export function badges(s: Snapshot): Badge[] {
  const reached = (p: number) => s.milestone_claims.some((c) => c.percent >= p)
  const everPlus = !!s.subscription
  return [
    { name: 'First step', how: 'Reach any milestone', earned: reached(1) },
    { name: 'Halfway there', how: 'Reach 50% of a goal', earned: reached(50) },
    { name: 'Goal finisher', how: 'Fully fund a pocket', earned: reached(100) },
    { name: 'Seven in a row', how: 'Save seven days running', earned: s.coin_entries.some((e) => e.kind === 'streak') || s.streak >= 7 },
    { name: 'Challenger', how: 'Finish a challenge', earned: s.user_challenges.some((c) => c.status === 'completed') },
    { name: 'Plus member', how: 'Join DreamPocket Plus', earned: everPlus, plus: true },
    { name: 'Many pockets', how: 'Fund three pockets with Plus', earned: everPlus && s.goals.filter((g) => g.saved_amount > 0).length >= 3, plus: true },
  ]
}

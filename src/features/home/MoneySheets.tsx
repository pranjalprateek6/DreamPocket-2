import { Pause, Play, Trash2, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button, IconButton } from '@/components/ui/Button'
import { AmountInput, Chips, Field, FormError, Select } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { Badge } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { fullDate, inr } from '@/lib/format'
import { remaining } from '@/lib/goals'
import { newKey } from '@/lib/keys'
import type { AutoRule, Goal } from '@/lib/types'

type SheetProps = { open: boolean; onClose: () => void }

const quick = 'tnum h-10 rounded-full bg-secondary px-4 text-sm font-semibold transition-[background-color,scale] duration-150 hover:bg-secondary-hover active:scale-96'
function QuickAmounts({ values, onPick, max }: { values: number[]; onPick: (v: string) => void; max?: number }) {
  const usable = max === undefined ? values : values.filter((v) => v < max)
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      {usable.map((v) => <button key={v} type="button" onClick={() => onPick(String(v))} className={quick}>{inr(v)}</button>)}
      {max !== undefined && max > 0 && <button type="button" onClick={() => onPick(String(max))} className={quick}>All, {inr(max)}</button>}
    </div>
  )
}

export function AddMoneySheet(p: SheetProps) {
  return <Sheet {...p} title="Add demo money" description="This tops up your simulated wallet. No bank or card is charged."><AddMoneyForm onDone={p.onClose} /></Sheet>
}
function AddMoneyForm({ onDone }: { onDone: () => void }) {
  const s = useSnap()
  const [amount, setAmount] = useState('')
  const [key] = useState(newKey)
  const n = Number(amount)
  const { run, busy, error } = useAction('add_money', { success: `${inr(n)} added to Unallocated` })
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await run({ p_amount: n, p_key: key })) onDone() }}>
      <Field label="Amount" error={error?.message} hint={n > 0 ? `New wallet balance: ${inr(s.wallet.balance + n)}` : `Up to ${inr(s.settings.max_top_up)} at a time`}>
        {(p) => <AmountInput big data-autofocus {...p} value={amount} onChange={setAmount} />}
      </Field>
      <QuickAmounts values={[500, 1000, 5000, 10000]} onPick={setAmount} />
      <Button type="submit" size="lg" className="mt-6 w-full" busy={busy} disabled={!(n > 0)}>Add {n > 0 ? inr(n) : 'money'}</Button>
    </form>
  )
}

export function AddSavingsSheet({ goal, ...p }: SheetProps & { goal: Goal | null }) {
  const s = useSnap()
  return (
    <Sheet {...p} title={goal ? `Save to ${goal.name}` : 'Move to a pocket'} description={`${inr(s.wallet.unallocated)} unallocated`}>
      <AddSavingsForm goal={goal} onDone={p.onClose} />
    </Sheet>
  )
}
function AddSavingsForm({ goal, onDone }: { goal: Goal | null; onDone: () => void }) {
  const s = useSnap()
  const open = s.goals.filter((g) => g.status === 'active' && remaining(g) > 0)
  const [id, setId] = useState(goal?.id ?? open[0]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [key] = useState(newKey)
  const [adding, setAdding] = useState(false)
  const target = s.goals.find((g) => g.id === id)
  const n = Number(amount)
  const { run, busy, error } = useAction('allocate', { success: target ? `${inr(n)} saved to ${target.name}` : undefined })

  if (!target) return <><p className="text-muted">You have no active pocket to save into yet.</p><Link to="/pockets/new" className="mt-3 inline-block font-semibold text-accent-text">Create a pocket</Link></>
  if (s.wallet.unallocated <= 0 && !adding) {
    return <><p className="text-muted">Everything in your wallet is already in a pocket. Add demo money first, then save it here.</p><Button className="mt-5 w-full" size="lg" onClick={() => setAdding(true)}>Add demo money</Button></>
  }
  if (adding && s.wallet.unallocated <= 0) return <AddMoneyForm onDone={() => setAdding(false)} />
  const max = Math.min(s.wallet.unallocated, remaining(target))
  const problem = n > s.wallet.unallocated ? `You have ${inr(s.wallet.unallocated)} unallocated.` : n > remaining(target) ? `${target.name} only needs ${inr(remaining(target))} more.` : null
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await run({ p_goal: id, p_amount: n, p_key: key })) onDone() }}>
      {!goal && <Field label="Pocket" className="mb-4">{(p) => <Select {...p} value={id} onChange={(e) => setId(e.target.value)}>{open.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}</Field>}
      <Field label="Amount" error={problem ?? error?.message} hint={n > 0 ? `${target.name} will have ${inr(target.saved_amount + n)} of ${inr(target.target_amount)}` : `${inr(remaining(target))} to go`}>
        {(p) => <AmountInput big data-autofocus {...p} value={amount} onChange={setAmount} />}
      </Field>
      <QuickAmounts values={[100, 250, 500, 1000]} max={max} onPick={setAmount} />
      <Button type="submit" size="lg" className="mt-6 w-full" busy={busy} disabled={!(n > 0) || !!problem}>Save {n > 0 ? inr(n) : ''}</Button>
    </form>
  )
}

export function MoveSheet({ goal, ...p }: SheetProps & { goal: Goal }) {
  return <Sheet {...p} title={`Move from ${goal.name}`} description={`${inr(goal.saved_amount)} available`}><MoveForm goal={goal} onDone={p.onClose} /></Sheet>
}
function MoveForm({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const s = useSnap()
  const others = s.goals.filter((g) => g.id !== goal.id && g.status === 'active' && remaining(g) > 0)
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [key] = useState(newKey)
  const dest = others.find((g) => g.id === to)
  const n = Number(amount)
  const max = Math.min(goal.saved_amount, dest ? remaining(dest) : Infinity)
  const { run, busy, error } = useAction('reallocate', { success: `${inr(n)} moved to ${dest?.name ?? 'Unallocated'}` })
  const problem = n > goal.saved_amount ? `${goal.name} has ${inr(goal.saved_amount)}.` : dest && n > remaining(dest) ? `${dest.name} only needs ${inr(remaining(dest))} more.` : null
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await run({ p_from: goal.id, p_to: to || null, p_amount: n, p_key: key })) onDone() }}>
      <Field label="Move to" className="mb-4">
        {(p) => <Select {...p} value={to} onChange={(e) => setTo(e.target.value)}><option value="">Unallocated</option>{others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}
      </Field>
      <Field label="Amount" error={problem ?? error?.message} hint={n > 0 ? `${goal.name} will have ${inr(goal.saved_amount - n)} left` : undefined}>
        {(p) => <AmountInput big data-autofocus {...p} value={amount} onChange={setAmount} />}
      </Field>
      <QuickAmounts values={[250, 500, 1000]} max={max} onPick={setAmount} />
      <Button type="submit" size="lg" className="mt-6 w-full" busy={busy} disabled={!(n > 0) || !!problem}>Move {n > 0 ? inr(n) : ''}</Button>
    </form>
  )
}

const every = { daily: 'every day', weekly: 'every week', monthly: 'every month' }
export function AutoSaveSheet(p: SheetProps) {
  return <Sheet {...p} title="Auto Save" description="Moves a set amount from Unallocated into a pocket on a schedule. Simulated."><AutoSaveBody onDone={p.onClose} /></Sheet>
}
function AutoSaveBody({ onDone }: { onDone: () => void }) {
  const s = useSnap()
  const open = s.goals.filter((g) => g.status === 'active' && remaining(g) > 0)
  const [adding, setAdding] = useState(s.auto_rules.length === 0)
  const [id, setId] = useState(open.find((g) => !s.auto_rules.some((r) => r.goal_id === g.id))?.id ?? open[0]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [freq, setFreq] = useState<AutoRule['frequency']>('weekly')
  const save = useAction('save_auto_rule', { success: 'Auto Save is on' })
  const n = Number(amount)
  const exists = s.auto_rules.some((r) => r.goal_id === id)
  return (
    <>
      <ul className="divide-y divide-line">{s.auto_rules.map((r) => <RuleRow key={r.id} onRan={onDone} rule={r} goal={s.goals.find((g) => g.id === r.goal_id)!} />)}</ul>
      {!adding && <Button variant="secondary" className="mt-4 w-full" onClick={() => setAdding(true)}>Add a schedule</Button>}
      {adding && (open.length === 0 ? <p className="text-muted">Create an active pocket first, then schedule savings into it.</p> : (
        <form className={s.auto_rules.length ? 'border-t border-line pt-5' : ''} onSubmit={async (e) => {
          e.preventDefault()
          if (await save.run({ p_goal: id, p_amount: n, p_frequency: freq, p_active: true })) { setAdding(false); setAmount('') }
        }}>
          <div className="space-y-4">
            <Field label="Pocket" hint={exists ? 'This replaces its current schedule.' : undefined}>{(p) => <Select {...p} value={id} onChange={(e) => setId(e.target.value)}>{open.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>}</Field>
            <Field label="Amount each time">{(p) => <AmountInput {...p} value={amount} onChange={setAmount} />}</Field>
            <Chips wrap label="How often" value={freq} onChange={setFreq} options={[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
            <FormError>{save.error?.message}</FormError>
          </div>
          <Button type="submit" size="lg" className="mt-5 w-full" busy={save.busy} disabled={!(n > 0)}>Turn on Auto Save</Button>
        </form>
      ))}
    </>
  )
}
function RuleRow({ rule: r, goal, onRan }: { rule: AutoRule; goal: Goal; onRan: () => void }) {
  const save = useAction('save_auto_rule', { success: r.active ? 'Auto Save paused' : 'Auto Save resumed', toastError: true })
  const now = useAction('run_auto_rule', { success: `Auto Save ran for ${goal.name}` })
  const del = useAction('delete_auto_rule', { success: 'Schedule removed', toastError: true })
  return (
    <li className="py-5 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <div><p className="title text-lg">{inr(r.amount)} {every[r.frequency]}</p><p className="text-muted">To {goal.name}{r.active ? `, next on ${fullDate(r.next_run_at)}` : ''}</p></div>
        <Badge tone={r.active ? 'good' : 'plain'}>{r.active ? 'On' : 'Paused'}</Badge>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" variant="secondary" busy={save.busy} icon={r.active ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          onClick={() => save.run({ p_goal: r.goal_id, p_amount: r.amount, p_frequency: r.frequency, p_active: !r.active })}>{r.active ? 'Pause' : 'Resume'}</Button>
        <Button size="sm" variant="secondary" busy={now.busy} icon={<Zap className="size-4" aria-hidden />} onClick={async () => { if (await now.run({ p_rule: r.id, p_key: newKey() })) onRan() }}>Run now</Button>
        <IconButton label={`Remove schedule for ${goal.name}`} className="ml-auto size-9" disabled={del.busy} onClick={() => del.run({ p_rule: r.id })}><Trash2 className="size-4.5" /></IconButton>
      </div>
      {now.error && <p role="alert" className="mt-2 text-sm text-bad">{now.error.message}</p>}
    </li>
  )
}

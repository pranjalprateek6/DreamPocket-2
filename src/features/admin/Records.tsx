import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { PageHeader, Section } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { AmountInput, Chips, Field, FormError, Input, Select } from '@/components/ui/Field'
import { Confirm, Sheet } from '@/components/ui/Sheet'
import { Badge } from '@/components/ui/States'
import { useAction, useAdmin } from '@/lib/data'
import { dateTime, fullDate, inr, num, plural } from '@/lib/format'
import { percent } from '@/lib/goals'
import { newKey } from '@/lib/keys'
import type { AdminUser, Goal, GoalStatus, TxStatus, TxType } from '@/lib/types'
import { STATUS, TX } from '../history/TransactionRow'
import { STATUS_LABEL } from '../pockets/PocketCard'
import { DataTable } from './parts'

const onPlus = (u: AdminUser) => !!u.subscription && u.subscription.status !== 'expired'
const useNames = () => { const a = useAdmin(); return (id: string) => a.users.find((u) => u.id === id)?.full_name ?? 'Unknown' }

export function Overview() {
  const a = useAdmin()
  const [restoring, setRestoring] = useState(false)
  const restore = useAction('admin_restore_defaults', { success: 'Default configuration restored' })
  const off = a.users.filter((u) => !u.balanced)
  const paid = a.transactions.filter((t) => t.type === 'payment' && t.status === 'success')
  const members = a.users.filter(onPlus)
  const stats: [string, string][] = [
    ['Users', num(a.users.length)], ['Simulated balances', inr(a.users.reduce((n, u) => n + u.balance, 0))], ['Open pockets', num(a.users.reduce((n, u) => n + u.open_goals, 0))],
    ['Plus members', num(members.length)], ['Monthly Plus revenue', inr(members.filter((u) => u.subscription!.status === 'active').reduce((n, u) => n + u.subscription!.price, 0))],
    [plural(paid.length, 'demo payment'), inr(paid.reduce((n, t) => n + t.amount, 0))], ['Cashback pending', inr(a.cashback.filter((c) => c.status === 'pending').reduce((n, c) => n + c.amount, 0))],
    ['Vouchers claimed', num(a.redemptions.filter((r) => r.code).length)],
  ]
  return (
    <>
      <PageHeader title="Overview" sub="All figures are simulated." />
      <div className="mb-10 flex items-center gap-3 text-lg font-semibold">
        {off.length ? <TriangleAlert className="size-5.5 text-bad" aria-hidden /> : <CircleCheck className="size-5.5 text-accent-text" aria-hidden />}
        <p>{off.length ? `${plural(off.length, 'wallet')} do not match the ledger: ${off.map((u) => u.full_name).join(', ')}` : `All ${num(a.users.length)} wallets match the ledger.`}</p>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-9 border-y border-line py-9 md:grid-cols-4">{stats.map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end"><dt className="mt-1.5 text-muted">{k}</dt><dd className="display tnum text-3xl">{v}</dd></div>)}</dl>
      <Section title="Default configuration" className="mt-14">
        <p className="max-w-[62ch] text-muted">Puts prices, milestones, coins, offers, vouchers and challenges back to their original values. Items you created are kept, and user data is not touched.</p>
        <Button variant="secondary" className="mt-4" onClick={() => setRestoring(true)}>Restore defaults</Button>
      </Section>
      <Confirm open={restoring} onClose={() => setRestoring(false)} title="Restore the default configuration?" body="Your changes to the built-in items will be overwritten." action="Restore" danger busy={restore.busy} error={restore.error?.message} onConfirm={async () => { if (await restore.run()) setRestoring(false) }} />
    </>
  )
}

export function UsersAdmin() {
  const a = useAdmin()
  const [id, setId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const user = a.users.find((u) => u.id === id)
  const rows = a.users.filter((u) => `${u.full_name} ${u.email}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <PageHeader title="Users" sub="Membership and promotional coins for each account." />
      <Input type="search" aria-label="Search users" placeholder="Search by name or email" className="mb-6 max-w-md" value={q} onChange={(e) => setQ(e.target.value)} />
      <DataTable caption="Users" rows={rows} rowKey={(u) => u.id} empty="No users match." columns={[
        { head: 'Name', cell: (u) => <><span className="block font-semibold">{u.full_name}</span><span className="block text-sm text-muted">{u.email ?? 'Demo visitor'}</span></> },
        { head: 'Plan', cell: (u) => <Badge tone={onPlus(u) ? 'good' : 'plain'}>{onPlus(u) ? (u.subscription!.status === 'cancelling' ? 'Plus, ending' : 'Plus') : 'Free'}</Badge> },
        { head: 'Wallet', right: true, cell: (u) => inr(u.balance) }, { head: 'Pockets', right: true, cell: (u) => u.open_goals }, { head: 'Coins', right: true, cell: (u) => num(u.coins) },
        { head: 'Joined', cell: (u) => fullDate(u.created_at) }, { head: '', right: true, cell: (u) => <Button size="sm" variant="secondary" aria-label={`Manage ${u.full_name}`} onClick={() => setId(u.id)}>Manage</Button> },
      ]} />
      <Sheet open={!!user} onClose={() => setId(null)} title={user?.full_name ?? ''} description={user?.email}>{user && <ManageUser key={user.id} user={user} />}</Sheet>
    </>
  )
}
function ManageUser({ user }: { user: AdminUser }) {
  const plan = useAction('admin_set_plan', { success: 'Membership updated', toastError: true })
  const [coins, setCoins] = useState('')
  const [reason, setReason] = useState('')
  const [key, setKey] = useState(newKey)
  const grant = useAction('admin_grant_coins', { success: 'DreamCoins added' })
  const plus = onPlus(user)
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div><p className="title text-lg">{plus ? 'DreamPocket Plus' : 'Free plan'}</p><p className="text-sm text-muted">{plus ? `${user.subscription!.status === 'cancelling' ? 'Ends' : 'Renews'} ${fullDate(user.subscription!.renews_at)}` : `${plural(user.open_goals, 'open pocket')}`}</p></div>
        <Button size="sm" variant="secondary" busy={plan.busy} onClick={() => plan.run({ p_user: user.id, p_plan: plus ? 'free' : 'plus' })}>{plus ? 'End Plus' : 'Start Plus'}</Button>
      </div>
      <form className="space-y-4 border-t border-line pt-5" onSubmit={async (e) => {
        e.preventDefault()
        if (await grant.run({ p_user: user.id, p_amount: Number(coins), p_reason: reason, p_key: key })) { setCoins(''); setReason(''); setKey(newKey()) }
      }}>
        <Field label="Promotional DreamCoins" hint={`Current balance: ${num(user.coins)}`}>{(p) => <Input {...p} inputMode="numeric" value={coins} onChange={(e) => /^\d{0,6}$/.test(e.target.value) && setCoins(e.target.value)} />}</Field>
        <Field label="Reason" hint="The user sees this in their points history.">{(p) => <Input {...p} maxLength={80} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        <FormError>{grant.error?.message}</FormError>
        <Button type="submit" className="w-full" busy={grant.busy} disabled={!Number(coins) || !reason.trim()}>Add DreamCoins</Button>
      </form>
    </div>
  )
}

export function PocketsAdmin() {
  const a = useAdmin()
  const name = useNames()
  const [id, setId] = useState<string | null>(null)
  const [st, setSt] = useState<'all' | GoalStatus>('all')
  const goal = a.goals.find((g) => g.id === id)
  return (
    <>
      <PageHeader title="Pockets" sub="Savings goals across all users." />
      <div className="mb-6"><Chips label="Status" value={st} onChange={setSt} options={[{ value: 'all', label: 'All' }, ...(Object.keys(STATUS_LABEL) as GoalStatus[]).map((v) => ({ value: v, label: STATUS_LABEL[v] }))]} /></div>
      <DataTable caption="Pockets" rows={a.goals.filter((g) => st === 'all' || g.status === st)} rowKey={(g) => g.id} empty="No pockets with this status." columns={[
        { head: 'Pocket', cell: (g) => <><span className="block font-semibold">{g.name}</span><span className="block text-sm text-muted">{g.category}</span></> }, { head: 'User', cell: (g) => name(g.user_id) },
        { head: 'Saved', right: true, cell: (g) => inr(g.saved_amount) }, { head: 'Target', right: true, cell: (g) => inr(g.target_amount) }, { head: 'Progress', right: true, cell: (g) => `${percent(g)}%` },
        { head: 'Status', cell: (g) => <Badge tone={g.status === 'completed' ? 'good' : g.status === 'paused' ? 'warn' : 'plain'}>{STATUS_LABEL[g.status]}</Badge> },
        { head: '', right: true, cell: (g) => <Button size="sm" variant="secondary" aria-label={`Edit ${g.name}`} onClick={() => setId(g.id)}>Edit</Button> },
      ]} />
      <Sheet open={!!goal} onClose={() => setId(null)} title={goal?.name ?? ''} description={goal && name(goal.user_id)}>{goal && <EditGoal key={goal.id} goal={goal} onDone={() => setId(null)} />}</Sheet>
    </>
  )
}
function EditGoal({ goal, onDone }: { goal: Goal; onDone: () => void }) {
  const [title, setTitle] = useState(goal.name)
  const [target, setTarget] = useState(String(goal.target_amount))
  const [status, setStatus] = useState<GoalStatus>(goal.status)
  const save = useAction('admin_update_goal', { success: 'Pocket updated' })
  const archived = goal.status === 'archived'
  const options: GoalStatus[] = goal.status === 'completed' ? ['completed', 'archived'] : archived ? ['archived', 'active'] : ['active', 'paused', 'completed', 'archived']
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await save.run({ p_goal: goal.id, p_name: title, p_target: Number(target), p_status: status })) onDone() }}>
      <Field label="Name">{(p) => <Input {...p} maxLength={60} disabled={archived} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Target amount" hint={`${inr(goal.saved_amount)} saved`}>{(p) => <AmountInput {...p} disabled={archived} value={target} onChange={setTarget} />}</Field>
      <Field label="Status" hint={status === 'archived' && !archived ? 'The saved amount returns to the user’s Unallocated balance.' : undefined}>{(p) => <Select {...p} value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)}>{options.map((o) => <option key={o} value={o}>{STATUS_LABEL[o]}</option>)}</Select>}</Field>
      <FormError>{save.error?.message}</FormError>
      <Button type="submit" size="lg" className="w-full" busy={save.busy}>Save changes</Button>
    </form>
  )
}

export function TransactionsAdmin() {
  const a = useAdmin()
  const name = useNames()
  const [type, setType] = useState<'all' | TxType>('all')
  const [status, setStatus] = useState<'all' | TxStatus>('all')
  const [who, setWho] = useState('all')
  const [shown, setShown] = useState(50)
  const rows = a.transactions.filter((t) => (type === 'all' || t.type === type) && (status === 'all' || t.status === status) && (who === 'all' || t.user_id === who))
  return (
    <>
      <PageHeader title="Transactions" sub="Simulated activity, newest first. Read only." />
      <div className="mb-6 grid max-w-3xl gap-3 sm:grid-cols-3">
        <Select aria-label="User" value={who} onChange={(e) => setWho(e.target.value)}><option value="all">All users</option>{a.users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}</Select>
        <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as TxType)}><option value="all">All types</option>{(Object.keys(TX) as TxType[]).map((t) => <option key={t} value={t}>{TX[t].label}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as TxStatus)}><option value="all">All statuses</option>{(Object.keys(STATUS) as TxStatus[]).map((t) => <option key={t} value={t}>{STATUS[t].label}</option>)}</Select>
      </div>
      <DataTable caption="Transactions" rows={rows.slice(0, shown)} rowKey={(t) => t.id} empty="No transactions match these filters." columns={[
        { head: 'Date', cell: (t) => dateTime(t.created_at) }, { head: 'User', cell: (t) => name(t.user_id) }, { head: 'Description', cell: (t) => t.description }, { head: 'Type', cell: (t) => TX[t.type].label },
        { head: 'Amount', right: true, cell: (t) => inr(t.amount) }, { head: 'Status', cell: (t) => <Badge tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Badge> },
      ]} />
      <div className="mt-4 flex items-center gap-4 text-muted"><span>Showing {num(Math.min(shown, rows.length))} of {num(rows.length)}{a.transactions.length >= 1000 && ' most recent'}</span>{rows.length > shown && <Button size="sm" variant="secondary" onClick={() => setShown(shown + 100)}>Show more</Button>}</div>
    </>
  )
}

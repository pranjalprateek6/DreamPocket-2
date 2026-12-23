import { ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { List, PageHeader, Rows } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { Chips, SearchInput } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { Badge, EmptyState } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { dateTime, inr, num, relativeDay, dayKey } from '@/lib/format'
import type { Snapshot, Transaction, TxType } from '@/lib/types'
import { amountText, STATUS, TransactionRow, TX } from './TransactionRow'

const filters = {
  All: null, Deposits: ['deposit'], Payments: ['payment', 'subscription'], Savings: ['allocation', 'reallocation'],
  Cashback: ['cashback', 'cashback_reversal'], Refunds: ['refund'], Rewards: ['reward'],
} satisfies Record<string, TxType[] | null>
type Filter = keyof typeof filters

function pocketOf(s: Snapshot, t: Transaction): string | undefined {
  const name = (id: string | null) => s.goals.find((g) => g.id === id)?.name
  if (t.type === 'reallocation') return `${name(t.goal_id) ?? 'Pocket'} to ${name(t.to_goal_id) ?? 'Unallocated'}`
  if (t.type === 'subscription' || t.type === 'reward') return name(t.goal_id)
  return name(t.goal_id) ?? 'Unallocated'
}

export function History() {
  const s = useSnap()
  const [params, setParams] = useSearchParams()
  const [filter, setFilter] = useState<Filter>('All')
  const [q, setQ] = useState('')
  const types = filters[filter] as TxType[] | null
  const list = s.transactions.filter((t) => (!types || types.includes(t.type)) && `${t.description} ${pocketOf(s, t) ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  const byDay = new Map<string, Transaction[]>()
  for (const t of list) byDay.set(dayKey(t.created_at), [...(byDay.get(dayKey(t.created_at)) ?? []), t])
  const days = [...byDay]
  const open = s.transactions.find((t) => t.id === params.get('tx'))
  return (
    <>
      <PageHeader title="History" sub="Every simulated movement in your wallet." />
      <div>
        <SearchInput className="mb-5 max-w-xl" aria-label="Search transactions" placeholder="Search by merchant or pocket" value={q} onChange={(e) => setQ(e.target.value)} />
        <Chips label="Filter transactions" options={Object.keys(filters) as Filter[]} value={filter} onChange={setFilter} />
        <div className="mt-10 space-y-12">
          {days.map(([day, txs]) => (
            <section key={day}>
              <h2 className="title mb-3 text-xl">{relativeDay(txs[0].created_at)}</h2>
              <List>{txs.map((t) => <TransactionRow key={t.id} tx={t} pocket={pocketOf(s, t)} onOpen={() => setParams({ tx: t.id }, { replace: true })} />)}</List>
            </section>
          ))}
          {!list.length && <EmptyState icon={ReceiptText} title={s.transactions.length ? 'No matching transactions' : 'No transactions yet'} body={s.transactions.length ? 'Try another filter or search.' : 'Add demo money from Home to see your first entry.'}
            action={s.transactions.length ? <Button variant="secondary" onClick={() => { setFilter('All'); setQ('') }}>Clear filters</Button> : undefined} />}
        </div>
        {s.transactions.length >= 500 && <p className="mt-6 text-center text-sm text-muted">Showing your latest 500 transactions.</p>}
      </div>
      <Sheet open={!!open} onClose={() => setParams({}, { replace: true })} title={open?.description ?? ''} description={open && `${TX[open.type].label}, ${dateTime(open.created_at)}`}>
        {open && <TxDetail tx={open} />}
      </Sheet>
    </>
  )
}

function TxDetail({ tx }: { tx: Transaction }) {
  const s = useSnap()
  const settle = useAction('resolve_payment')
  const refund = useAction('refund_payment', { success: `${inr(tx.amount)} refunded` })
  const cb = s.cashback.find((c) => c.transaction_id === tx.id)
  const pocket = pocketOf(s, tx)
  const legs = s.entries.filter((e) => e.transaction_id === tx.id)
  const err = settle.error ?? refund.error
  return (
    <>
      <p className="display tnum text-5xl">{amountText(tx)}</p>
      <Badge className="mt-3" tone={STATUS[tx.status].tone}>{STATUS[tx.status].label}</Badge>
      {tx.meta.failure && <p className="mt-3 text-muted">{tx.meta.failure}</p>}
      <Rows className="mt-6 border-t border-line" items={[
        ...(tx.merchant ? [['Merchant', tx.merchant]] as [string, string][] : []),
        ...(pocket ? [['Pocket', pocket]] as [string, string][] : []),
        ...(tx.meta.discount ? [['Bill before discount', inr(tx.meta.bill!)], ['Demo discount', `−${inr(tx.meta.discount)}`]] as [string, string][] : []),
        ...(cb ? [['Demo cashback', <Link key="cb" to="/cashback" className="text-accent-text">{inr(cb.amount)}, {cb.status}</Link>]] as [string, React.ReactNode][] : []),
        ...(tx.meta.coins ? [['DreamCoins', num(tx.meta.coins)]] as [string, string][] : []),
        ...legs.map((e): [string, string] => [`${s.goals.find((g) => g.id === e.goal_id)?.name ?? 'Unallocated'} after this`, inr(e.balance_after)]),
        ...(tx.meta.off_wallet ? [['Charged to', 'Simulated card, not your wallet']] as [string, string][] : []),
        ['Reference', <span key="r" className="text-sm uppercase">{tx.id.slice(0, 8)}</span>],
      ]} />
      {err && <p role="alert" className="mt-3 text-sm text-bad">{err.message}</p>}
      {tx.type === 'payment' && tx.status === 'pending' && (
        <div className="mt-5">
          <p className="mb-3 text-sm text-muted">Demo control: decide how this payment settles.</p>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" disabled={settle.busy} onClick={() => settle.run({ p_tx: tx.id, p_success: false })}>Mark failed</Button>
            <Button busy={settle.busy} onClick={() => settle.run({ p_tx: tx.id, p_success: true })}>Mark successful</Button>
          </div>
        </div>
      )}
      {tx.type === 'payment' && tx.status === 'success' && <Button variant="secondary" className="mt-5 w-full" busy={refund.busy} onClick={() => refund.run({ p_tx: tx.id })}>Simulate refund to {s.goals.find((g) => g.id === tx.goal_id)?.status === 'archived' ? 'Unallocated' : pocket}</Button>}
    </>
  )
}

import { BadgePercent } from 'lucide-react'
import { useState } from 'react'
import { ObjectThumb } from '@/components/brand/Picture'
import { List, PageHeader } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Chips } from '@/components/ui/Field'
import { Badge, EmptyState, type Tone } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { fullDate, inr } from '@/lib/format'
import { objectFor } from '@/lib/objects'
import type { Cashback } from '@/lib/types'

const tone: Record<Cashback['status'], Tone> = { pending: 'warn', confirmed: 'good', rejected: 'bad' }
const label: Record<Cashback['status'], string> = { pending: 'Pending', confirmed: 'Confirmed', rejected: 'Rejected' }

export function CashbackRow({ c }: { c: Cashback }) {
  const act = useAction('resolve_cashback', { toastError: true })
  const s = useSnap()
  const spent = s.transactions.find((t) => t.id === c.transaction_id)
  return (
    <div className="py-4">
      <div className="flex items-center gap-4">
        <ObjectThumb kind={objectFor(s.offers.find((o) => o.id === c.offer_id)?.category, c.merchant)} />
        <div className="min-w-0 flex-1"><p className="font-semibold">{c.merchant}</p>
          <p className="text-sm text-muted">{spent && `${inr(spent.amount)} on `}{fullDate(c.created_at)}</p></div>
        <div className="flex flex-col items-end gap-1"><span className="tnum text-lg font-semibold">{inr(c.amount)}</span><Badge tone={tone[c.status]}>{label[c.status]}</Badge></div>
      </div>
      {c.status === 'pending' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pl-16">
          <p className="text-sm text-muted">Expected by {fullDate(c.due_at)}. Demo control:</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={act.busy} onClick={() => act.run({ p_id: c.id, p_confirm: false })}>Reject</Button>
            <Button size="sm" disabled={act.busy} onClick={() => act.run({ p_id: c.id, p_confirm: true })}>Confirm now</Button>
          </div>
        </div>
      )}
      {c.status === 'rejected' && c.reason && <p className="mt-1 pl-16 text-sm text-muted">{c.reason}</p>}
    </div>
  )
}

export function CashbackTracker() {
  const s = useSnap()
  const [st, setSt] = useState<'all' | Cashback['status']>('all')
  const list = s.cashback.filter((c) => st === 'all' || c.status === st)
  return (
    <>
      <PageHeader title="Cashback" back="/deals" sub="Confirmed cashback goes to Unallocated, ready to move into a pocket. All amounts are simulated." />
      <div>
        <Chips label="Cashback status" value={st} onChange={setSt} options={[{ value: 'all', label: 'All' }, ...(['pending', 'confirmed', 'rejected'] as const).map((v) => ({ value: v, label: label[v] }))]} />
        {list.length ? <List className="mt-8">{list.map((c) => <CashbackRow key={c.id} c={c} />)}</List>
          : <EmptyState className="mt-5" icon={BadgePercent} title="No cashback here yet" body="Activate an offer, then pay that merchant from any pocket." action={<ButtonLink to="/deals">Browse deals</ButtonLink>} />}
      </div>
    </>
  )
}

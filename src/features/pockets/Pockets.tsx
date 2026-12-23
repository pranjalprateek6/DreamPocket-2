import { Layers, Plus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/layout/Page'
import { ButtonLink } from '@/components/ui/Button'
import { Chips } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/States'
import { useSnap } from '@/lib/data'
import { inr, plural } from '@/lib/format'
import { canOpenGoal, isOpen, planOf } from '@/lib/goals'
import type { Goal } from '@/lib/types'
import { WalletSplit } from '../home/WalletSplit'
import { PocketCard, UnallocatedPocket } from './PocketCard'

const tabs = { open: 'Active', completed: 'Completed', archived: 'Archived' } as const
type Tab = keyof typeof tabs
const inTab = (g: Goal, t: Tab) => (t === 'open' ? isOpen(g) : g.status === t)

export function Pockets() {
  const s = useSnap()
  const [tab, setTab] = useState<Tab>('open')
  const list = s.goals.filter((g) => inTab(g, tab))
  const limit = planOf(s).goal_limit
  const open = s.goals.filter(isOpen).length
  const saved = s.goals.reduce((n, g) => n + g.saved_amount, 0)
  return (
    <>
      <PageHeader title="Pockets" sub={`${inr(saved)} set aside, ${inr(s.wallet.unallocated)} unallocated`}
        action={<ButtonLink to="/pockets/new" icon={<Plus className="size-5" aria-hidden />}>New pocket</ButtonLink>} />
      <WalletSplit className="mb-10 lg:mb-12" />
      <Chips label="Show pockets" value={tab} onChange={setTab} options={(Object.keys(tabs) as Tab[]).map((t) => ({ value: t, label: `${tabs[t]} (${s.goals.filter((g) => inTab(g, t)).length})` }))} />
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
        {list.map((g) => <PocketCard key={g.id} goal={g} />)}
        {tab === 'open' && list.length > 0 && s.wallet.unallocated > 0 && <UnallocatedPocket />}
      </div>
      {!list.length && (tab === 'open'
        ? <EmptyState icon={Layers} title="No active pockets" body="Create one for something you want, and give it a target." action={<ButtonLink to="/pockets/new">Create a pocket</ButtonLink>} />
        : <EmptyState icon={Layers} title={`Nothing ${tab} yet`} body={tab === 'completed' ? 'Pockets you finish are kept here with their history.' : 'Archive a pocket to put it away. Its money goes back to Unallocated.'} />)}
      {!canOpenGoal(s) && open > (limit ?? 0) && (
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-line pt-7">
          <p className="max-w-[60ch]"><span className="title block text-xl">Your {plural(open, 'pocket')} are safe.</span> <span className="mt-1.5 block text-muted">The Free plan includes {limit} active pocket. To add another, upgrade or bring your active pockets under the limit.</span></p>
          <ButtonLink to="/plus" variant="secondary">See Plus</ButtonLink>
        </div>
      )}
    </>
  )
}

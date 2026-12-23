import { Check, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Picture } from '@/components/brand/Picture'
import { PageHeader } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Chips, SearchInput } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/States'
import { useSnap } from '@/lib/data'
import { inr, shortDate } from '@/lib/format'
import { objectFor } from '@/lib/objects'
import { benefitKind, benefitLabel, isLive, OFFER_CATEGORIES } from '@/lib/offers'

export function Deals() {
  const s = useSnap()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('All')
  const term = q.trim().toLowerCase()
  const list = s.offers.filter((o) => isLive(o) && (cat === 'All' || o.category === cat) && `${o.merchant} ${o.title} ${o.category}`.toLowerCase().includes(term))
  const sum = (st: string) => s.cashback.filter((c) => c.status === st).reduce((n, c) => n + c.amount, 0)
  return (
    <>
      <PageHeader title="DreamDeals" back="/home" sub="Illustrative offers for this demo. DreamPocket has no partnership with the brands named here."
        action={<ButtonLink to="/cashback" variant="secondary">Track cashback</ButtonLink>} />
      <p className="mb-9 text-lg"><span className="tnum font-semibold">{inr(sum('pending'))}</span> cashback pending, <span className="tnum font-semibold text-accent-text">{inr(sum('confirmed'))}</span> confirmed</p>
      <SearchInput className="mb-5 max-w-xl" aria-label="Search merchants" placeholder="Search merchants" value={q} onChange={(e) => setQ(e.target.value)} />
      <Chips label="Deal category" options={['All', ...OFFER_CATEGORIES]} value={cat} onChange={setCat} />
      <div className="mt-9 grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-12">
        {list.map((o) => (
          <Link key={o.id} to={`/deals/${o.id}`} className="block rounded-2xl outline-offset-4 transition-[scale] duration-150 active:scale-[0.98]">
            <span className="relative block">
              <Picture kind={objectFor(o.category, o.merchant)} className="aspect-square rounded-2xl" />
              {(s.activations.includes(o.id) || o.plus_only) && <span className="absolute top-3 left-3 inline-flex h-7 items-center gap-1 rounded-full bg-white px-2.5 text-xs font-semibold text-ink">{s.activations.includes(o.id) ? <><Check className="size-3.5" strokeWidth={2.8} aria-hidden />Active</> : 'Plus'}</span>}
            </span>
            <h2 className="title mt-3.5 text-xl">{o.merchant}</h2>
            <p className="mt-1 font-semibold">{o.kind === 'cashback_percent' && o.max_benefit > 0 ? 'Up to ' : ''}{benefitLabel(o)} <span className="lowercase">{benefitKind(o)}</span></p>
            <p className="mt-1 text-sm text-muted">{o.min_spend > 0 ? `Spend ${inr(o.min_spend)} or more` : 'No minimum spend'}. Ends {shortDate(o.expires_at)}.</p>
          </Link>
        ))}
      </div>
      {!list.length && <EmptyState icon={SearchX} title="No deals match" body="Check the spelling, or look in another category." action={<Button variant="secondary" onClick={() => { setQ(''); setCat('All') }}>Show all deals</Button>} />}
    </>
  )
}

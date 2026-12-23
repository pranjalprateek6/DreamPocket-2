import { motion } from 'framer-motion'
import { Check, Clock3, Store, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { GoalPicture, HollowPocket, Picture } from '@/components/brand/Picture'
import { PageHeader, Rows } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { AmountInput, Chips, Field, Input, SearchInput, Select } from '@/components/ui/Field'
import { Sheet } from '@/components/ui/Sheet'
import { Badge } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { cx, inr } from '@/lib/format'
import { isPlus, spendable } from '@/lib/goals'
import { newKey } from '@/lib/keys'
import { benefitLabel, isLive, OFFER_CATEGORIES, quote } from '@/lib/offers'
import { objectFor } from '@/lib/objects'
import type { ActionResult, Goal, OfferCategory, TxStatus } from '@/lib/types'

type Outcome = 'success' | 'pending' | 'failed'
interface Shop { name: string; category: OfferCategory }

export function Pay() {
  const s = useSnap()
  const [params, setParams] = useSearchParams()
  const shopName = params.get('merchant')
  const listed = s.offers.find((o) => o.merchant === shopName)
  const shop: Shop | null = shopName ? { name: shopName, category: listed?.category ?? ((params.get('category') as OfferCategory) || 'Shopping') } : null
  const [round, setRound] = useState(0)
  const choose = (next: Shop | null) => {
    const q = new URLSearchParams(params)
    if (next) { q.set('merchant', next.name); q.set('category', next.category) } else { q.delete('merchant'); q.delete('category') }
    setParams(q)
  }
  if (!shop) return <ChooseMerchant onPick={choose} />
  return <Checkout key={`${shop.name}${round}`} shop={shop} pocketHint={params.get('pocket')} onBack={() => choose(null)} onAgain={() => { setRound(round + 1); choose(null) }} />
}

const share = (amount: number, g: Goal) => Math.max(0, Math.min(100, (amount / g.target_amount) * 100))

function ChooseMerchant({ onPick }: { onPick: (m: Shop) => void }) {
  const s = useSnap()
  const [q, setQ] = useState('')
  const [other, setOther] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState<OfferCategory>('Shopping')
  const shops = s.offers.filter((o) => isLive(o) && o.merchant.toLowerCase().includes(q.trim().toLowerCase()))
  const tile = 'group block rounded-2xl text-left outline-offset-4 transition-[scale] duration-150 active:scale-[0.98]'
  return (
    <>
      <PageHeader title="Pay" sub="Choose a demo merchant. Payments are simulated, so no real money moves." />
      <SearchInput className="max-w-xl" aria-label="Search merchants" placeholder="Search merchants" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-5 lg:gap-y-9">
        {shops.map((o) => (
          <button key={o.id} type="button" onClick={() => onPick({ name: o.merchant, category: o.category })} className={tile}>
            <Picture kind={objectFor(o.category, o.merchant)} className="aspect-square rounded-2xl" />
            <span className="title mt-3 block text-lg">{o.merchant}</span>{' '}
            <span className="block text-muted">{o.plus_only && !isPlus(s) ? 'Plus offer' : `${benefitLabel(o)} ${o.kind === 'discount_percent' ? 'off' : 'back'}`}</span>
          </button>
        ))}
        <button type="button" onClick={() => { setName(q); setOther(true) }} className={tile}>
          <span aria-hidden className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-edge text-muted transition-colors duration-150 group-hover:text-fg"><Store className="size-9" strokeWidth={1.5} /></span>
          <span className="title mt-3 block text-lg">Another merchant</span>{' '}<span className="block text-muted">Type any name</span>
        </button>
      </div>
      <Sheet open={other} onClose={() => setOther(false)} title="Another merchant" description="Any name works in the demo.">
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onPick({ name: name.trim(), category }) }}>
          <Field label="Merchant name">{(p) => <Input {...p} data-autofocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Category">{(p) => <Select {...p} value={category} onChange={(e) => setCategory(e.target.value as OfferCategory)}>{OFFER_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
          <Button type="submit" size="lg" className="w-full" disabled={!name.trim()}>Continue</Button>
        </form>
      </Sheet>
    </>
  )
}

interface Done extends ActionResult { due: number; source: string; left: number; before: number; goal: Goal | undefined }

function Checkout({ shop, pocketHint, onBack, onAgain }: { shop: Shop; pocketHint: string | null; onBack: () => void; onAgain: () => void }) {
  const s = useSnap()
  const plus = isPlus(s)
  const pockets = s.goals.filter((g) => spendable(g) && (g.saved_amount > 0 || g.status === 'active'))
  const [amount, setAmount] = useState('')
  const [from, setFrom] = useState<string | null>(pocketHint && pockets.some((g) => g.id === pocketHint) ? pocketHint : pockets.find((g) => g.saved_amount > 0)?.id ?? 'free')
  const [key] = useState(newKey)
  const [confirming, setConfirming] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>('success')
  const [result, setResult] = useState<Done | null>(null)
  const pay = useAction('pay')
  const activate = useAction('activate_offer', { success: 'Offer activated', toastError: true })

  const bill = Number(amount)
  const offer = s.offers.filter((o) => o.merchant === shop.name && isLive(o)).sort((a, b) => Number(s.activations.includes(b.id)) - Number(s.activations.includes(a.id)))[0]
  const q = quote(s, offer, bill, plus)
  const due = bill - q.discount
  const goal = pockets.find((g) => g.id === from)
  const available = goal ? goal.saved_amount : s.wallet.unallocated
  const source = goal?.name ?? 'Unallocated'
  const left = available - due
  const short = bill > 0 && left < 0
  const ready = bill > 0 && !short

  if (result) return <Result shop={shop} r={result} onAgain={onAgain} />

  const summary: [string, React.ReactNode][] = [
    ['Merchant', shop.name], ['Amount', inr(bill || 0)], ...(q.discount > 0 ? [['Demo discount', `−${inr(q.discount)}`], ['You pay', inr(due)]] as [string, string][] : []),
    ['From', source], ['Remaining balance', short ? 'Not enough' : inr(left)], ['Cashback', q.cashback > 0 ? <span key="c" className="text-accent-text">{inr(q.cashback)}</span> : inr(0)],
  ]
  const options = [...pockets.map((g) => ({ id: g.id, name: g.name, amount: g.saved_amount, goal: g as Goal | undefined })), { id: 'free', name: 'Unallocated', amount: s.wallet.unallocated, goal: undefined }]

  return (
    <>
      <PageHeader title={`Pay ${shop.name}`} back="/pay" sub={`${shop.category}, demo merchant`} action={<Button variant="secondary" onClick={onBack}>Change</Button>} />
      <div className="grid gap-12 lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-20">
        <div className="min-w-0">
          <Field label="Amount">{(p) => <AmountInput big data-autofocus {...p} value={amount} onChange={setAmount} />}</Field>

          {offer && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="min-w-0"><p className="font-semibold">{offer.title}</p>
                <p className="text-muted">{q.reason && bill > 0 ? q.reason : `${offer.min_spend > 0 ? `Minimum ${inr(offer.min_spend)}` : 'No minimum'}${offer.max_benefit > 0 ? `, up to ${inr(offer.max_benefit)}` : ''}`}</p></div>
              {s.activations.includes(offer.id) ? <Badge tone="good"><Check className="size-3.5" strokeWidth={2.6} aria-hidden />Active</Badge>
                : offer.plus_only && !plus ? <ButtonLink size="sm" variant="secondary" to="/plus">Plus only</ButtonLink>
                  : <Button size="sm" variant="secondary" busy={activate.busy} onClick={() => activate.run({ p_offer: offer.id })}>Activate</Button>}
            </div>
          )}

          <fieldset className="mt-12">
            <legend className="title mb-5 text-2xl">Pay from</legend>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4 lg:gap-x-5">
              {options.map((o) => {
                const on = from === o.id
                const enough = o.amount >= due && o.amount > 0
                return (
                  <label key={o.id} className="group block">
                    <input type="radio" name="pocket" className="peer sr-only" checked={on} onChange={() => setFrom(o.id)} />
                    <span className={cx('pocket relative block aspect-[4/5] overflow-hidden transition-[box-shadow,scale] duration-150 group-active:scale-[0.98] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-6 peer-focus-visible:outline-fg', on && 'ring-4 ring-accent-mark ring-offset-3 ring-offset-bg')}>
                      {o.goal ? <GoalPicture goal={o.goal} percent={share(on && ready ? left : o.amount, o.goal)} className="absolute! inset-0" />
                        : <HollowPocket className="pocket absolute! inset-0 grid! place-items-center"><span className="display tnum text-2xl">{inr(on && ready ? left : o.amount)}</span></HollowPocket>}
                      <span aria-hidden className={cx('absolute top-3 right-3 grid size-7 place-items-center rounded-full', on ? 'bg-accent text-accent-ink' : 'border-2 border-white bg-ink/40', !on && !o.goal && 'border-control! bg-transparent')}>{on && <Check className="size-4" strokeWidth={3.2} />}</span>
                    </span>
                    <span className="title mt-3 block truncate text-lg">{o.name}</span>{' '}
                    <span className={cx('tnum block', bill > 0 && !enough ? 'text-warn' : 'text-muted')}>{bill > 0 && !enough ? `${inr(o.amount)}, not enough` : `${inr(o.amount)} available`}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        </div>

        <section aria-label="Payment Summary" className="panel p-6 lg:sticky lg:top-28 lg:p-7">
          <h2 className="title text-2xl">Payment Summary</h2>
          <Rows items={summary} className="mt-3" />
          {ready && <p className="mt-2 text-muted">Only {source} goes down. Your other pockets stay as they are.</p>}
          {short && <p role="alert" className="mt-2 text-warn">{source} has {inr(available)}. Choose another pocket or a smaller amount.</p>}
          <Button size="lg" className="mt-6 w-full" disabled={!ready} onClick={() => { pay.clearError(); setConfirming(true) }}>Confirm & Pay</Button>
          <p className="mt-4 text-center text-sm text-muted">Demo payment. No real money moves.</p>
        </section>
      </div>

      <Sheet open={confirming} onClose={() => !pay.busy && setConfirming(false)} title={`Pay ${inr(due)} to ${shop.name}?`} description={`${source} will have ${inr(left)} left.`}
        footer={<>
          {pay.error && <p role="alert" className="mb-3 text-bad">{pay.error.message}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Button size="lg" variant="secondary" disabled={pay.busy} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button size="lg" busy={pay.busy} onClick={async () => {
              const r = await pay.run({ p_merchant: shop.name, p_category: shop.category, p_amount: bill, p_goal: goal?.id ?? null, p_offer: offer && !q.reason ? offer.id : null, p_outcome: outcome, p_key: key })
              if (r) { setConfirming(false); setResult({ ...r, due, source, left, before: available, goal }) }
            }}>{pay.busy ? 'Paying' : `Pay ${inr(due)}`}</Button>
          </div>
        </>}>
        <Chips wrap label="Simulated outcome" value={outcome} onChange={setOutcome} options={[{ value: 'success', label: 'Succeeds' }, { value: 'pending', label: 'Stays pending' }, { value: 'failed', label: 'Fails' }]} />
        <p className="mt-3 text-muted">Demo control: choose how this payment turns out. Money leaves the pocket only if it succeeds.</p>
      </Sheet>
    </>
  )
}

const looks: Record<Exclude<TxStatus, 'refunded'>, { icon: typeof Check; ring: string; title: string }> = {
  success: { icon: Check, ring: 'bg-ink text-white', title: 'Payment successful' },
  pending: { icon: Clock3, ring: 'bg-warn/15 text-warn', title: 'Payment pending' },
  failed: { icon: X, ring: 'bg-bad/15 text-bad', title: 'Payment failed' },
}

/** A payment that worked turns the whole screen emerald, while the pocket behind it goes down to what is left. */
function Result({ shop, r, onAgain }: { shop: Shop; r: Done; onAgain: () => void }) {
  const status = (r.status ?? 'success') as keyof typeof looks
  const { icon: Icon, ring, title } = looks[status]
  const ok = status === 'success'
  const [level, setLevel] = useState(r.before)
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [])
  useEffect(() => {
    if (!ok) return
    const t = setTimeout(() => setLevel(r.left), 450)
    return () => clearTimeout(t)
  }, [ok, r.left])
  return (
    <motion.div role="status" data-theme={ok ? 'flood' : undefined} className={cx(ok && 'fixed inset-0 z-20 overflow-y-auto bg-bg px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-32 text-fg lg:px-10 lg:pt-28 lg:pb-16')}
      initial={ok ? { clipPath: 'circle(0% at 50% 70%)' } : { opacity: 0 }} animate={ok ? { clipPath: 'circle(150% at 50% 70%)' } : { opacity: 1 }} transition={{ duration: ok ? 0.6 : 0.2, ease: [0.16, 1, 0.3, 1] }}>
      <div className="mx-auto grid min-h-full max-w-5xl content-center items-center gap-10 py-4 md:grid-cols-[20rem_1fr] md:gap-16 lg:grid-cols-[24rem_1fr]">
        <div className="mx-auto w-48 md:w-full">
          {r.goal ? <GoalPicture goal={r.goal} percent={share(level, r.goal)} gauge className="pocket-lg aspect-[4/5]" />
            : <HollowPocket className={cx('pocket-lg grid! aspect-[4/5] place-items-center', ok && 'border-control')}><span className="display tnum text-3xl md:text-5xl">{inr(ok ? r.left : r.before)}</span></HollowPocket>}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-3"><span className={cx('grid size-9 shrink-0 place-items-center rounded-full', ring)}><Icon className="size-5" strokeWidth={2.8} aria-hidden /></span><h1 className="title text-2xl">{title}</h1></div>
          <p className="display tnum mt-4 text-[clamp(3.5rem,15vw,6rem)]">{inr(r.due)}</p>
          <p className="mt-3 text-lg">{ok ? `Paid to ${shop.name} from ${r.source}` : status === 'pending' ? `Nothing has left ${r.source} yet. Settle it from History.` : `Nothing left ${r.source}. You can try again.`}</p>
          <Rows className="mt-7 border-y border-line" items={ok ? [
            [`${r.source} balance`, <span key="b"><span className="font-normal line-through">{inr(r.before)}</span> {inr(r.left)}</span>],
            ['Demo cashback', r.cashback ? `${inr(r.cashback)} pending` : 'None'], ['DreamCoins', r.coins ? `+${r.coins}` : 'None'], ...(r.voucher ? [['Unlocked', r.voucher] as [string, string]] : []),
          ] : [['Merchant', shop.name], [`${r.source} balance`, `${inr(r.before)}, unchanged`]]} />
          <div className="mt-7 grid grid-cols-2 gap-3 md:flex">
            <ButtonLink size="lg" className="max-md:px-3" to={`/history?tx=${r.transaction_id}`}>View details</ButtonLink>
            <Button variant="secondary" size="lg" className="max-md:px-3" onClick={onAgain}>{status === 'failed' ? 'Try again' : 'New payment'}</Button>
          </div>
          <p className="mt-6">Simulated. No real money moved.</p>
        </div>
      </div>
    </motion.div>
  )
}

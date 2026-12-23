import { useState } from 'react'
import { Picture } from '@/components/brand/Picture'
import { PageHeader, Rows, Section } from '@/components/layout/Page'
import { PlanTable } from '@/components/PlanTable'
import { Button } from '@/components/ui/Button'
import { Confirm, Sheet } from '@/components/ui/Sheet'
import { useAction, useSnap } from '@/lib/data'
import { fullDate, inr, plural } from '@/lib/format'
import { isOpen, isPlus } from '@/lib/goals'
import { newKey } from '@/lib/keys'
import type { Plan } from '@/lib/types'

const column = (p: Plan) => ({ name: p.name, price: p.price, limit: p.goal_limit, rate: p.coin_multiplier })

export function Plus() {
  const s = useSnap()
  const [sheet, setSheet] = useState<'buy' | 'cancel' | 'expire' | null>(null)
  const [key, setKey] = useState(newKey)
  const start = useAction('start_plus', { success: 'Welcome to DreamPocket Plus' })
  const resume = useAction('start_plus', { success: 'Your membership will renew', toastError: true })
  const cancel = useAction('cancel_plus', { success: 'Renewal turned off' })
  const expire = useAction('expire_plus', { success: 'Membership ended' })
  const plus = s.plans.find((p) => p.code === 'plus')!
  const on = isPlus(s)
  const sub = s.subscription
  const open = s.goals.filter(isOpen).length
  const free = s.plans.find((p) => p.code === 'free')!
  return (
    <>
      <PageHeader title="Membership" back="/profile" />
      <div className="mb-14 grid items-center gap-8 md:grid-cols-[1fr_1.1fr] md:gap-12 lg:mb-20 lg:gap-20">
        <Picture kind="card" className="aspect-square w-full rounded-3xl md:aspect-[5/6] lg:aspect-square" />
        <div>
          <h2 className="display text-[clamp(2.75rem,11vw,4.5rem)]">{on ? 'You are on Plus' : 'Save for more than one thing'}</h2>
          <p className="mt-5 max-w-[46ch] text-lg text-muted">{on ? 'Unlimited pockets, double DreamCoins, and every premium voucher and challenge.' : `${plus.name} opens unlimited pockets, a higher DreamCoins rate and the premium vouchers. ${inr(plus.price)} a month, simulated.`}</p>
          {!on && <Button size="lg" className="mt-7" onClick={() => { setKey(newKey()); start.clearError(); setSheet('buy') }}>Upgrade</Button>}
        </div>
      </div>

      <div className="grid gap-14 lg:grid-cols-[1.35fr_1fr] lg:gap-20">
        <Section title="Compare plans" className="min-w-0">
          <PlanTable free={column(free)} plus={column(plus)} freeFoot={on ? undefined : 'Current plan'} plusFoot={on ? 'Current plan' : undefined} />
        </Section>
        <Section title="Your membership">
          <Rows className="border-y border-line" items={[
            ['Plan', on ? plus.name : free.name],
            ['Status', on ? (sub!.status === 'cancelling' ? 'Ends at the end of this period' : 'Active') : sub ? 'Plus expired' : 'Active'],
            ...(on ? [['Price', `${inr(sub!.price)} per month`], [sub!.status === 'cancelling' ? 'Ends on' : 'Renews on', fullDate(sub!.renews_at)]] : sub?.ended_at ? [['Plus ended on', fullDate(sub.ended_at)]] : []) as [string, string][],
            ['Active pockets', on ? `${open}, no limit` : `${open} of ${free.goal_limit ?? 'unlimited'}`],
          ]} />
          {!on && open > (free.goal_limit ?? Infinity) && <p className="mt-5">Your {plural(open, 'pocket')} from Plus are preserved. You can keep saving into them, but new ones need Plus or a free slot.</p>}
          {on && (
            <div className="mt-6 flex flex-col items-start gap-3">
              {sub!.status === 'active' ? <Button variant="secondary" onClick={() => { cancel.clearError(); setSheet('cancel') }}>Cancel subscription</Button>
                : <Button busy={resume.busy} onClick={() => resume.run({ p_key: newKey() })}>Keep Plus</Button>}
              <Button variant="quiet" size="sm" className="-ml-4" onClick={() => { expire.clearError(); setSheet('expire') }}>Demo control: end it now</Button>
            </div>
          )}
          <p className="mt-5 text-muted">Membership payments are simulated. No card is charged and your wallet balance does not change.</p>
        </Section>
      </div>

      <Sheet open={sheet === 'buy'} onClose={() => setSheet(null)} title={`Upgrade to ${plus.name}`} description="Simulated checkout. No payment gateway is connected."
        footer={<>
          {start.error && <p role="alert" className="mb-3 text-bad">{start.error.message}</p>}
          <Button size="lg" className="w-full" busy={start.busy} onClick={async () => { if (await start.run({ p_key: key })) setSheet(null) }}>Start Plus for {inr(plus.price)}</Button>
        </>}>
        <Rows items={[['Plan', `${plus.name}, monthly`], ['Due today', inr(plus.price)], ['Charged to', 'Simulated card'], ['Renews', 'Every month until cancelled']]} />
      </Sheet>
      <Confirm open={sheet === 'cancel'} onClose={() => setSheet(null)} title="Cancel your subscription?" action="Cancel subscription" danger busy={cancel.busy} error={cancel.error?.message}
        body={`You keep Plus until ${sub ? fullDate(sub.renews_at) : 'the end of the period'}. After that, every pocket you have stays, but you cannot add new ones above the Free limit.`}
        onConfirm={async () => { if (await cancel.run()) setSheet(null) }} />
      <Confirm open={sheet === 'expire'} onClose={() => setSheet(null)} title="End Plus now?" action="End now" danger busy={expire.busy} error={expire.error?.message}
        body="This skips ahead to the end of the billing period, so you can see how the Free plan treats your existing pockets." onConfirm={async () => { if (await expire.run()) setSheet(null) }} />
    </>
  )
}

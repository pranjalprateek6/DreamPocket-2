import { Check, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { inr } from '@/lib/format'

export interface PlanColumn { name: string; price: number; limit: number | null; rate: number }

/** Free and Plus side by side. The Plus column is one continuous pocket, so the eye runs straight down what it adds. */
export function PlanTable({ free, plus, freeFoot, plusFoot }: { free: PlanColumn; plus: PlanColumn; freeFoot?: ReactNode; plusFoot?: ReactNode }) {
  const limit = (n: number | null) => (n === null ? 'Unlimited' : String(n))
  const rows: [string, string | boolean, string | boolean][] = [
    ['Active pockets', limit(free.limit), limit(plus.limit)], ['DreamCoins rate', `${free.rate}x`, `${plus.rate}x`],
    ['Milestones and rewards', true, true], ['Standard offers', true, true], ['Reminders', true, true],
    ['Premium vouchers and offers', false, true], ['Premium challenges', false, true], ['Advanced insights', false, true], ['Pocket themes', false, true], ['Exclusive badges', false, true],
  ]
  const cell = (v: string | boolean, strong?: boolean) => typeof v === 'string' ? <span className={strong ? 'font-semibold' : undefined}>{v}</span>
    : v ? <Check className="mx-auto size-5" strokeWidth={2.6} aria-label="Included" /> : <Minus className="mx-auto size-5 text-faint" aria-label="Not included" />
  const price = (p: PlanColumn) => <><span className="title block text-lg @[34rem]:text-2xl">{p.name.replace('DreamPocket ', '')}</span><span className="display tnum mt-2 block text-[clamp(1.5rem,7.5cqi,3.25rem)]">{inr(p.price)}</span><span className="mt-1.5 block text-sm font-normal">{p.price > 0 ? 'per month' : 'always'}</span></>
  return (
    <div className="@container"><table className="w-full table-fixed border-separate border-spacing-0">
      <colgroup><col className="w-[38%]" /><col /><col /></colgroup>
      <thead><tr>
        <th scope="col" className="text-left"><span className="sr-only">Feature</span></th>
        <th scope="col" className="px-2 pt-7 pb-6 align-top text-muted">{price(free)}</th>
        <th scope="col" className="rounded-t-[1.125rem] bg-accent px-2 pt-7 pb-6 align-top text-accent-ink">{price(plus)}</th>
      </tr></thead>
      <tbody>{rows.map(([n, a, b]) => (
        <tr key={n}>
          <th scope="row" className="border-t border-line py-3.5 pr-3 text-left font-medium">{n}</th>
          <td className="border-t border-line py-3.5 text-center text-muted">{cell(a)}</td>
          <td className="border-t border-accent-ink/20 bg-accent py-3.5 text-center text-accent-ink">{cell(b, true)}</td>
        </tr>
      ))}</tbody>
      <tfoot><tr>
        <td className="border-t border-line" />
        <td className="border-t border-line px-2 py-6 text-center align-top text-sm text-muted @[34rem]:text-base">{freeFoot}</td>
        <td className="rounded-b-[3.25rem] border-t border-accent-ink/20 bg-accent px-2 pt-6 pb-9 text-center align-top text-sm font-semibold text-accent-ink @[34rem]:text-base">{plusFoot}</td>
      </tr></tfoot>
    </table></div>
  )
}

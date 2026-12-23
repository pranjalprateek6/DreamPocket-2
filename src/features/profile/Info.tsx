import { ChevronDown } from 'lucide-react'
import { Picture } from '@/components/brand/Picture'
import { List, PageHeader, Rows } from '@/components/layout/Page'
import { ButtonLink } from '@/components/ui/Button'
import { backend } from '@/lib/backend'
import { useSnap } from '@/lib/data'
import { inr } from '@/lib/format'

export function Help() {
  const s = useSnap()
  const plus = s.plans.find((p) => p.code === 'plus')!
  const limit = s.plans.find((p) => p.code === 'free')!.goal_limit
  const faqs: [string, string][] = [
    ['Is any of this real money?', 'No. Balances, payments, refunds, cashback and vouchers are all simulated. DreamPocket does not hold funds, connect to a bank or charge a card in this prototype.'],
    ['What is Unallocated?', 'Money in your wallet that is not in a pocket yet. Your wallet balance is always your pockets plus Unallocated.'],
    ['What happens when I pay from a pocket?', 'Only that pocket goes down, and only if the payment succeeds. A failed or pending payment leaves every balance as it was.'],
    ['How do refunds work?', 'A refund returns the money to the pocket that paid. If that pocket has been archived, it goes to Unallocated. Cashback and DreamCoins from the purchase are taken back.'],
    ['When does cashback arrive?', 'It starts as pending and is confirmed after a while. You can confirm or reject it yourself from the Cashback page to see each outcome. Confirmed cashback goes to Unallocated.'],
    ['Can I earn a milestone twice?', 'No. Each milestone pays once per pocket, even if the balance drops and climbs again.'],
    ['How is my saving streak counted?', 'One day for each calendar day, Indian time, that you put money into a pocket. Miss a day and it starts again.'],
    ['What are DreamCoins worth?', 'They are promotional points for claiming demo vouchers. They have no cash value and cannot be withdrawn.'],
    ['What happens if Plus ends?', `You keep every pocket and all your savings. To open another, you need to be under the Free limit of ${limit ?? 'unlimited'} active, or rejoin Plus at ${inr(plus.price)} a month.`],
    ...(s.user.is_demo ? [['How do I start the demo again?', 'Open Profile and choose Reset demo data.'] as [string, string]] : []),
  ]
  return (
    <>
      <PageHeader title="Help and support" back="/profile" />
      <List>
        {faqs.map(([q, a]) => (
          <details key={q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden /></summary>
            <p className="max-w-[66ch] pb-6 text-muted">{a}</p>
          </details>
        ))}
      </List>
    </>
  )
}

export function About() {
  return (
    <>
      <PageHeader title="About" back="/profile" />
      <div className="grid gap-10 md:grid-cols-[1fr_1.2fr] lg:gap-20">
        <div aria-hidden className="grid grid-cols-3 gap-3 self-start">
          {([['console', 30], ['coast', 65], ['sneaker', 100]] as const).map(([k, p]) => <Picture key={k} kind={k} percent={p} className="pocket-md aspect-[2/3]" />)}
        </div>
        <div>
          <p className="title text-3xl">Save for what matters. Spend with purpose.</p>
          <p className="mt-4 max-w-[58ch] text-lg text-muted">DreamPocket splits one balance into pockets for the things you are saving for, rewards you for reaching milestones, and lets you pay straight from the pocket you saved in.</p>
          <Rows className="mt-9 border-y border-line" items={[['Type', 'Prototype, simulation only'], ['Real funds held', 'None'], ['Identity documents', 'Never requested'], ['Your data', backend.mode === 'local' ? 'Stored in this browser' : 'Stored in Supabase, visible only to you and admins'], ['Brand offers', 'Illustrative, no partnerships']]} />
          <ButtonLink to="/help" variant="secondary" className="mt-7">Read common questions</ButtonLink>
        </div>
      </div>
    </>
  )
}

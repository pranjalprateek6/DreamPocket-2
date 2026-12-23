import { Check, Copy, Gift, Lock } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Coins } from '@/components/brand/Logo'
import { Picture } from '@/components/brand/Picture'
import { Ticket } from '@/components/ui/Ticket'
import { List, PageHeader, Rows, Section } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Chips } from '@/components/ui/Field'
import { useFeedback } from '@/components/ui/Feedback'
import { Confirm, Sheet } from '@/components/ui/Sheet'
import { Badge, EmptyState, type Tone } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { daysLeft, fullDate, num } from '@/lib/format'
import { isPlus } from '@/lib/goals'
import { newKey } from '@/lib/keys'
import { objectFor } from '@/lib/objects'
import type { Redemption, Reward, RewardCategory } from '@/lib/types'

const tabs = ['Available', 'Claimed', 'Redeemed', 'Expired', 'History'] as const
type Tab = (typeof tabs)[number]
const cats = ['All', 'Shopping', 'Fashion', 'Food', 'Gaming', 'Electronics', 'Travel', 'Cashback'] as const
const statusTone: Record<Redemption['status'], Tone> = { available: 'good', claimed: 'good', redeemed: 'plain', expired: 'plain' }
const statusText: Record<Redemption['status'], string> = { available: 'Ready to claim', claimed: 'Claimed', redeemed: 'Redeemed', expired: 'Expired' }

function Voucher({ reward: r, meta, dim, children }: { reward: Reward; meta: ReactNode; dim?: boolean; children?: ReactNode }) {
  return (
    <Ticket kind={objectFor(r.category, `${r.name} ${r.merchant}`)} dim={dim}>
      <div className="flex h-full min-w-0 flex-col py-5 pr-5 pl-6">
        <div className="flex items-start justify-between gap-2"><p className="title text-2xl">{r.value_label}</p>{r.plus_only && <Badge>Plus</Badge>}</div>
        <h3 className="mt-1.5 font-semibold">{r.name}</h3>
        <p className="text-sm text-muted">{r.merchant}, {r.category === 'Cashback' ? 'Cashback promotion' : r.category}</p>
        <p className="mt-3 text-sm">{r.description}</p>
        <p className="mt-1 text-sm text-muted">{r.terms}</p>
        <div className="mt-auto pt-3 text-sm text-muted">{meta}</div>
        {children && <div className="mt-4">{children}</div>}
      </div>
    </Ticket>
  )
}

export function Rewards() {
  const s = useSnap()
  const plus = isPlus(s)
  const [tab, setTab] = useState<Tab>('Available')
  const [cat, setCat] = useState<(typeof cats)[number]>('All')
  const [buying, setBuying] = useState<{ reward: Reward; key: string } | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const buy = useAction('buy_reward')
  const claim = useAction('claim_voucher', { toastError: true })

  const reward = (x: Redemption) => s.rewards.find((r) => r.id === x.reward_id)!
  const match = (r: Reward) => cat === 'All' || r.category === (cat as RewardCategory)
  const of = (st: Redemption['status']) => s.redemptions.filter((x) => x.status === st)
  const unlocked = of('available').filter((x) => match(reward(x)))
  const catalogue = s.rewards.filter((r) => r.active && r.unlock === 'coins' && match(r))
  const voucher = s.redemptions.find((x) => x.id === shown)

  return (
    <>
      <PageHeader title="Rewards" back="/home" sub="Demo vouchers you unlock by saving. They are simulated and have no value at real merchants." />
      <div className="mb-12 flex items-center gap-5 sm:gap-8 lg:mb-14">
        <Picture kind="coins" className="aspect-[4/5] w-32 shrink-0 rounded-3xl sm:w-44" />
        <div><p className="display tnum text-6xl sm:text-8xl">{num(s.coins)}</p><p className="mt-2 text-lg">DreamCoins to spend</p>
          <Link to="/coins" className="mt-2 -mb-2 inline-block rounded-md py-2 font-semibold text-accent-text underline-offset-4 hover:underline">Points history</Link></div>
      </div>
      <Chips label="Rewards by status" value={tab} onChange={setTab} options={tabs.map((t) => ({ value: t, label: t === 'History' || t === 'Available' ? t : `${t} (${of(t.toLowerCase() as Redemption['status']).length})` }))} />

      {tab === 'Available' && (
        <div className="mt-9 space-y-14">
          {unlocked.length > 0 && (
            <Section title="Unlocked for you">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
                {unlocked.map((x) => (
                  <Voucher key={x.id} reward={reward(x)} meta={<>From {x.source_label}. Claim by {fullDate(x.expires_at)}.</>}>
                    <Button size="sm" busy={claim.busy} onClick={async () => { const r = await claim.run({ p_redemption: x.id }); if (r) setShown(x.id) }}>Claim</Button>
                  </Voucher>
                ))}
              </div>
            </Section>
          )}
          <Section title="Spend DreamCoins">
            <div className="mb-6"><Chips label="Reward category" value={cat} onChange={setCat} options={cats} /></div>
            {catalogue.length ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
                {catalogue.map((r) => {
                  const locked = r.plus_only && !plus
                  const gap = r.coin_cost - s.coins
                  return (
                    <Voucher key={r.id} reward={r} meta={<><Coins className="text-base text-fg">{num(r.coin_cost)} DreamCoins</Coins><br />Valid {r.valid_days} days after you claim</>}>
                      {locked ? <ButtonLink to="/plus" size="sm" variant="secondary" icon={<Lock className="size-3.5" aria-hidden />}>Unlock with Plus</ButtonLink>
                        : <Button size="sm" variant="secondary" disabled={gap > 0} onClick={() => { buy.clearError(); setBuying({ reward: r, key: newKey() }) }}>{gap > 0 ? `${num(gap)} more coins needed` : 'Claim'}</Button>}
                    </Voucher>
                  )
                })}
              </div>
            ) : <EmptyState icon={Gift} title={`No ${cat.toLowerCase()} vouchers right now`} body="Try another category." />}
          </Section>
        </div>
      )}

      {(tab === 'Claimed' || tab === 'Redeemed' || tab === 'Expired') && (() => {
        const list = of(tab.toLowerCase() as Redemption['status'])
        return (
          <div className="mt-9 grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
            {list.map((x) => (
              <Voucher key={x.id} reward={reward(x)} dim={tab === 'Expired'} meta={tab === 'Claimed' ? `${daysLeft(x.expires_at)}, until ${fullDate(x.expires_at)}` : tab === 'Redeemed' ? `Used on ${fullDate(x.redeemed_at!)}` : `Expired. Was valid until ${fullDate(x.expires_at)}`}>
                {tab !== 'Expired' && <Button size="sm" variant={tab === 'Claimed' ? 'primary' : 'secondary'} onClick={() => setShown(x.id)}>{tab === 'Claimed' ? 'Use voucher' : 'View code'}</Button>}
              </Voucher>
            ))}
            {!list.length && <EmptyState className="md:col-span-2" icon={Gift} title={`No ${tab.toLowerCase()} rewards`} body={tab === 'Claimed' ? 'Claim one from Available and its code will be kept here.' : tab === 'Redeemed' ? 'Vouchers move here once you mark them used.' : 'Good. Nothing has gone to waste.'} />}
          </div>
        )
      })()}

      {tab === 'History' && (
        <List className="mt-9">
          {s.redemptions.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0"><p className="truncate font-semibold">{reward(x).name}</p><p className="text-sm text-muted">{x.source_label}, {fullDate(x.created_at)}</p></div>
              <Badge tone={statusTone[x.status]}>{statusText[x.status]}</Badge>
            </div>
          ))}
          {!s.redemptions.length && <p className="py-6 text-muted">Rewards you unlock or claim will be listed here.</p>}
        </List>
      )}

      <Confirm open={!!buying} onClose={() => setBuying(null)} title={buying ? `Claim ${buying.reward.name}?` : ''} busy={buy.busy} error={buy.error?.message} action="Claim"
        body={buying && `This uses ${num(buying.reward.coin_cost)} DreamCoins and leaves you with ${num(s.coins - buying.reward.coin_cost)}.`}
        onConfirm={async () => { const r = await buy.run({ p_reward: buying!.reward.id, p_key: buying!.key }); if (r) { setBuying(null); setShown(r.redemption_id!) } }} />
      <Sheet open={!!voucher} onClose={() => setShown(null)} title={voucher ? reward(voucher).name : ''} description={voucher && reward(voucher).merchant}>
        {voucher && <VoucherCode x={voucher} reward={reward(voucher)} />}
      </Sheet>
    </>
  )
}

function VoucherCode({ x, reward }: { x: Redemption; reward: Reward }) {
  const { toast } = useFeedback()
  const use = useAction('redeem_voucher', { success: 'Voucher marked as used', toastError: true })
  return (
    <>
      <button type="button" className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-control px-5 py-5 transition-colors duration-150 hover:bg-lift"
        onClick={async () => { try { await navigator.clipboard.writeText(x.code!); toast('Code copied') } catch { toast('Select the code to copy it', 'bad') } }}>
        <span className="title tnum text-2xl select-text">{x.code}</span><Copy className="size-5 text-accent-text" aria-label="Copy code" />
      </button>
      <Rows className="mt-3" items={[['Value', reward.value_label], ['Terms', reward.terms || 'None'], [x.status === 'redeemed' ? 'Used on' : 'Valid until', fullDate(x.status === 'redeemed' ? x.redeemed_at! : x.expires_at)]]} />
      <p className="mt-3 text-sm text-muted">Simulated code. It will not work at a real merchant.</p>
      {x.status === 'claimed' && <Button size="lg" className="mt-5 w-full" busy={use.busy} icon={<Check className="size-4.5" aria-hidden />} onClick={() => use.run({ p_redemption: x.id })}>Mark as used</Button>}
      <Link to="/deals" className="mt-4 block text-center font-semibold text-accent-text">Browse deals</Link>
    </>
  )
}

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { PageHeader } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Badge } from '@/components/ui/States'
import { useAction, useAdmin } from '@/lib/data'
import { addDays, dayKey, fullDate, inr, num, plural, todayKey } from '@/lib/format'
import { benefitLabel, isLive, OFFER_CATEGORIES } from '@/lib/offers'
import type { Challenge, Offer, Reward } from '@/lib/types'
import { DataTable, RecordForm, type Column, type FormField } from './parts'

const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))
const Live = ({ on, off = 'Off' }: { on: boolean; off?: string }) => <Badge tone={on ? 'good' : 'plain'}>{on ? 'Live' : off}</Badge>

/** List, create and edit for one catalogue table. */
function Catalogue<T extends { id: string }>({ title, sub, noun, fn, rows, columns, fields, blank, label, prepare = (v) => v }: {
  title: string; sub: string; noun: string; fn: string; rows: T[]; columns: Column<T>[]; fields: FormField<T>[]; blank: T; label: (r: T) => string; prepare?: (v: T) => object
}) {
  const [edit, setEdit] = useState<T | null>(null)
  const save = useAction(fn, { success: `${noun} saved` })
  const open = (r: T) => { save.clearError(); setEdit(r) }
  return (
    <>
      <PageHeader title={title} sub={sub} action={<Button icon={<Plus className="size-5" aria-hidden />} onClick={() => open(blank)}>New {noun.toLowerCase()}</Button>} />
      <DataTable caption={title} rows={rows} rowKey={(r) => r.id} empty="Nothing here yet." columns={[...columns, { head: '', right: true, cell: (r) => <Button size="sm" variant="secondary" aria-label={`Edit ${label(r)}`} onClick={() => open(r)}>Edit</Button> }]} />
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${noun.toLowerCase()}` : `New ${noun.toLowerCase()}`}>
        {edit && <RecordForm key={edit.id} initial={edit} fields={fields} busy={save.busy} error={save.error?.message} submit={edit.id ? 'Save changes' : `Create ${noun.toLowerCase()}`} onSave={async (v) => { if (await save.run({ p: { ...prepare(v), id: v.id || null } })) setEdit(null) }} />}
      </Sheet>
    </>
  )
}

export function OffersAdmin() {
  const a = useAdmin()
  const pct = (o: Offer) => o.kind !== 'cashback_flat'
  return (
    <Catalogue<Offer> title="Offers and cashback" noun="Offer" fn="admin_save_offer" rows={a.offers} label={(o) => o.merchant}
      sub="Cashback percentages, spend limits and eligibility. Changes apply to the next payment."
      blank={{ id: '', slug: '', merchant: '', category: 'Shopping', title: '', description: '', kind: 'cashback_percent', percent: 5, flat_amount: 0, min_spend: 500, max_benefit: 250, uses_per_user: 3, bonus_reward_id: null, plus_only: false, active: true, expires_at: addDays(todayKey(), 90) }}
      // End of the chosen day in India, so an offer runs through its last date.
      prepare={(o) => ({ ...o, expires_at: `${o.expires_at.length > 10 ? dayKey(o.expires_at) : o.expires_at}T23:59:59+05:30` })}
      columns={[
        { head: 'Merchant', cell: (o) => <><span className="block font-semibold">{o.merchant}</span><span className="block text-sm text-muted">{o.title}</span></> }, { head: 'Category', cell: (o) => o.category },
        { head: 'Benefit', cell: (o) => `${benefitLabel(o)} ${o.kind === 'discount_percent' ? 'discount' : 'cashback'}` }, { head: 'Min spend', right: true, cell: (o) => inr(o.min_spend) }, { head: 'Cap', right: true, cell: (o) => (o.max_benefit > 0 ? inr(o.max_benefit) : 'None') },
        { head: 'Ends', cell: (o) => fullDate(o.expires_at) }, { head: 'Status', cell: (o) => <span className="flex gap-1.5"><Live on={isLive(o)} off={o.active ? 'Ended' : 'Off'} />{o.plus_only && <Badge>Plus</Badge>}</span> },
      ]}
      fields={[
        { key: 'merchant', label: 'Merchant', type: 'text' }, { key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Description', type: 'area' },
        { key: 'category', label: 'Category', type: 'select', options: opts(OFFER_CATEGORIES) },
        { key: 'kind', label: 'Benefit', type: 'select', options: [{ value: 'cashback_percent', label: 'Cashback, percentage' }, { value: 'cashback_flat', label: 'Cashback, fixed amount' }, { value: 'discount_percent', label: 'Discount, percentage' }] },
        { key: 'percent', label: 'Percentage', type: 'int', when: pct }, { key: 'flat_amount', label: 'Cashback amount', type: 'money', when: (o) => !pct(o) },
        { key: 'min_spend', label: 'Minimum spend', type: 'money' }, { key: 'max_benefit', label: 'Cap', hint: '0 means no cap.', type: 'money', when: pct }, { key: 'uses_per_user', label: 'Uses per user', type: 'int' },
        { key: 'bonus_reward_id', label: 'First purchase voucher', type: 'select', options: [{ value: '', label: 'None' }, ...a.rewards.filter((r) => r.active && r.unlock === 'milestone').map((r) => ({ value: r.id, label: `${r.name}, ${r.value_label}` }))] },
        { key: 'expires_at', label: 'Last day', type: 'date' }, { key: 'plus_only', label: 'Plus members only', type: 'toggle' }, { key: 'active', label: 'Live', type: 'toggle' },
      ]} />
  )
}

export function RewardsAdmin() {
  const a = useAdmin()
  const claimed = (r: Reward) => a.redemptions.filter((x) => x.reward_id === r.id && x.code).length
  return (
    <Catalogue<Reward> title="Vouchers" noun="Voucher" fn="admin_save_reward" rows={a.rewards} label={(r) => r.name} sub="What users can unlock with milestones or claim with DreamCoins."
      blank={{ id: '', slug: '', name: '', merchant: '', category: 'Shopping', description: '', terms: '', value_label: '', unlock: 'coins', coin_cost: 300, plus_only: false, valid_days: 30, active: true }}
      columns={[
        { head: 'Voucher', cell: (r) => <><span className="block font-semibold">{r.name}</span><span className="block text-sm text-muted">{r.merchant}</span></> }, { head: 'Category', cell: (r) => r.category }, { head: 'Value', cell: (r) => r.value_label },
        { head: 'Unlocked by', cell: (r) => (r.unlock === 'coins' ? `${num(r.coin_cost)} coins` : 'Milestone') }, { head: 'Claimed', right: true, cell: claimed },
        { head: 'Status', cell: (r) => <span className="flex gap-1.5"><Live on={r.active} />{r.plus_only && <Badge>Plus</Badge>}</span> },
      ]}
      fields={[
        { key: 'name', label: 'Name', type: 'text' }, { key: 'merchant', label: 'Merchant', type: 'text' }, { key: 'value_label', label: 'Value shown', hint: 'For example, ₹250 off.', type: 'text' },
        { key: 'category', label: 'Category', type: 'select', options: opts(['Shopping', 'Fashion', 'Food', 'Gaming', 'Electronics', 'Travel', 'Cashback']) }, { key: 'description', label: 'Description', type: 'area' }, { key: 'terms', label: 'Terms', type: 'area' },
        { key: 'unlock', label: 'Unlocked by', type: 'select', options: [{ value: 'coins', label: 'Spending DreamCoins' }, { value: 'milestone', label: 'Reaching a milestone' }] },
        { key: 'coin_cost', label: 'Price in DreamCoins', type: 'int', when: (r) => r.unlock === 'coins' }, { key: 'valid_days', label: 'Valid for (days)', type: 'int' },
        { key: 'plus_only', label: 'Plus members only', type: 'toggle' }, { key: 'active', label: 'Live', type: 'toggle' },
      ]} />
  )
}

const kinds: Record<Challenge['kind'], { label: string; unit: string }> = {
  daily_amount: { label: 'Save an amount each day', unit: 'Days' }, weekly_amount: { label: 'Save an amount each week', unit: 'Weeks' }, streak: { label: 'Saving streak', unit: 'Days in a row' },
  goal_percent: { label: 'Reach a percentage of a goal', unit: 'Percent' }, complete_goal: { label: 'Complete goals', unit: 'Goals' }, goal_count: { label: 'Fund several pockets', unit: 'Pockets' },
}
export function ChallengesAdmin() {
  const a = useAdmin()
  return (
    <Catalogue<Challenge> title="Challenges" noun="Challenge" fn="admin_save_challenge" rows={a.challenges} label={(c) => c.title} sub="Progress is measured from the savings ledger, starting when a user joins."
      blank={{ id: '', slug: '', title: '', description: '', kind: 'weekly_amount', target: 4, min_amount: 500, duration_days: 28, reward_coins: 250, plus_only: false, active: true }}
      columns={[
        { head: 'Challenge', cell: (c) => <><span className="block font-semibold">{c.title}</span><span className="block text-sm text-muted">{kinds[c.kind].label}</span></> }, { head: 'Target', right: true, cell: (c) => `${num(c.target)}${c.kind === 'goal_percent' ? '%' : ''}` },
        { head: 'Time limit', right: true, cell: (c) => plural(c.duration_days, 'day') }, { head: 'Coins', right: true, cell: (c) => num(c.reward_coins) },
        { head: 'Joined', right: true, cell: (c) => num(a.participation[c.id]?.joined ?? 0) }, { head: 'Completed', right: true, cell: (c) => num(a.participation[c.id]?.completed ?? 0) },
        { head: 'Status', cell: (c) => <span className="flex gap-1.5"><Live on={c.active} />{c.plus_only && <Badge>Plus</Badge>}</span> },
      ]}
      fields={[
        { key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Description', type: 'area' }, { key: 'kind', label: 'Type', type: 'select', options: Object.entries(kinds).map(([value, k]) => ({ value, label: k.label })) },
        { key: 'target', label: 'Target', hint: 'Days, weeks, percent, goals or pockets, depending on the type.', type: 'int' }, { key: 'min_amount', label: 'Amount each day or week', type: 'money', when: (c) => c.kind === 'daily_amount' || c.kind === 'weekly_amount' },
        { key: 'duration_days', label: 'Time limit (days)', type: 'int' }, { key: 'reward_coins', label: 'DreamCoins reward', type: 'int' }, { key: 'plus_only', label: 'Plus members only', type: 'toggle' }, { key: 'active', label: 'Live', type: 'toggle' },
      ]} />
  )
}

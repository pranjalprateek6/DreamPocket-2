import { useState } from 'react'
import { Card, List, PageHeader, Section } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { AmountInput, Field, FormError, Input, Textarea, Toggle } from '@/components/ui/Field'
import { useAction, useAdmin } from '@/lib/data'
import { plural } from '@/lib/format'
import type { MilestoneRule, Plan, Setting } from '@/lib/types'

const digits = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => { if (/^\d{0,7}$/.test(e.target.value)) set(e.target.value) }

export function CoinsAdmin() {
  const a = useAdmin()
  return (
    <>
      <PageHeader title="Milestones and coins" sub="Changes apply to rewards issued from now on. Rewards already earned are not changed." />
      <div className="space-y-14">
        <Section title="Milestone rewards"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{a.milestone_rules.map((r) => <MilestoneForm key={JSON.stringify(r)} rule={r} />)}</div></Section>
        <Section title="DreamCoins and limits"><List>{a.settings.map((s) => <SettingRow key={`${s.key}${s.value}`} setting={s} />)}</List></Section>
      </div>
    </>
  )
}
function MilestoneForm({ rule }: { rule: MilestoneRule }) {
  const [title, setTitle] = useState(rule.title)
  const [coins, setCoins] = useState(String(rule.coins))
  const [voucher, setVoucher] = useState(rule.grants_voucher)
  const [on, setOn] = useState(rule.enabled)
  const save = useAction('admin_save_milestone', { success: `${rule.percent}% milestone saved` })
  const dirty = title !== rule.title || Number(coins) !== rule.coins || voucher !== rule.grants_voucher || on !== rule.enabled
  return (
    <Card className="p-6">
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void save.run({ p_percent: rule.percent, p_title: title, p_coins: Number(coins || 0), p_voucher: voucher, p_enabled: on }) }}>
        <p className="display text-4xl">{rule.percent}%</p>
        <Field label="Name">{(p) => <Input {...p} required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="DreamCoins">{(p) => <Input {...p} inputMode="numeric" value={coins} onChange={digits(setCoins)} />}</Field>
        <div className="divide-y divide-line"><Toggle label="Also give a voucher" checked={voucher} onChange={setVoucher} /><Toggle label="Enabled" checked={on} onChange={setOn} /></div>
        <FormError>{save.error?.message}</FormError>
        <Button type="submit" className="w-full" variant={dirty ? 'primary' : 'secondary'} disabled={!dirty} busy={save.busy}>Save</Button>
      </form>
    </Card>
  )
}
function SettingRow({ setting: s }: { setting: Setting }) {
  const [v, setV] = useState(String(s.value))
  const save = useAction('admin_save_setting', { success: `${s.label} saved`, toastError: true })
  const dirty = v !== '' && Number(v) !== s.value
  return (
    <form className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4" onSubmit={(e) => { e.preventDefault(); void save.run({ p_name: s.key, p_value: Number(v) }) }}>
      <label htmlFor={s.key} className="min-w-52 flex-1"><span className="block font-semibold">{s.label}</span><span className="block text-sm text-muted">{s.help}</span></label>
      <span className="flex items-center gap-2"><Input id={s.key} inputMode="numeric" className="w-28 text-right" value={v} onChange={digits(setV)} /><Button type="submit" size="sm" variant={dirty ? 'primary' : 'secondary'} disabled={!dirty} busy={save.busy} aria-label={`Save ${s.label}`}>Save</Button></span>
    </form>
  )
}

export function PlansAdmin() {
  const a = useAdmin()
  const live = a.users.filter((u) => u.subscription && u.subscription.status !== 'expired').length
  return (
    <>
      <PageHeader title="Plans" sub={`${plural(live, 'user')} on Plus. A new price applies to new members now and to existing members at renewal. Manage one person's membership from Users.`} />
      <div className="grid gap-4 lg:grid-cols-2">{a.plans.map((p) => <PlanForm key={JSON.stringify(p)} plan={p} />)}</div>
    </>
  )
}
function PlanForm({ plan }: { plan: Plan }) {
  const [name, setName] = useState(plan.name)
  const [price, setPrice] = useState(String(plan.price))
  const [limit, setLimit] = useState(plan.goal_limit === null ? '' : String(plan.goal_limit))
  const [mult, setMult] = useState(String(plan.coin_multiplier))
  const [features, setFeatures] = useState(plan.features.join('\n'))
  const save = useAction('admin_save_plan', { success: `${plan.name} saved` })
  const free = plan.code === 'free'
  return (
    <Card className="p-6">
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        void save.run({ p_code: plan.code, p_name: name, p_price: Number(price || 0), p_goal_limit: limit ? Number(limit) : null, p_multiplier: Number(mult || 1), p_features: features.split('\n').map((f) => f.trim()).filter(Boolean) })
      }}>
        <Field label="Name">{(p) => <Input {...p} required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Price per month" hint={free ? 'The Free plan stays at ₹0.' : undefined}>{(p) => <AmountInput {...p} disabled={free} value={price} onChange={setPrice} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Active pocket limit" hint="Leave empty for no limit.">{(p) => <Input {...p} inputMode="numeric" value={limit} onChange={digits(setLimit)} />}</Field>
          <Field label="DreamCoins multiplier">{(p) => <Input {...p} inputMode="decimal" value={mult} onChange={(e) => /^\d{0,2}(\.\d{0,2})?$/.test(e.target.value) && setMult(e.target.value)} />}</Field>
        </div>
        <Field label="Features, one per line">{(p) => <Textarea {...p} rows={8} value={features} onChange={(e) => setFeatures(e.target.value)} />}</Field>
        <FormError>{save.error?.message}</FormError>
        <Button type="submit" size="lg" className="w-full" busy={save.busy}>Save {plan.name}</Button>
      </form>
    </Card>
  )
}

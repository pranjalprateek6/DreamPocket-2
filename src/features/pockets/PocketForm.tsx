import { ImagePlus, Lock, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { headInk, Picture } from '@/components/brand/Picture'
import { PageHeader } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui/Button'
import { AmountInput, Field, FormError, Input, Select, Textarea } from '@/components/ui/Field'
import { useAction, useSnap } from '@/lib/data'
import { addDays, cx, inr, todayKey } from '@/lib/format'
import { canOpenGoal, CATEGORIES, COVER_FOR, COVER_NAMES, COVERS, isPlus, planOf, THEMES } from '@/lib/goals'
import { toDataUrl } from '@/lib/images'
import { newKey } from '@/lib/keys'
import type { Category, Goal, GoalTheme } from '@/lib/types'

export function NewPocket() {
  const s = useSnap()
  if (canOpenGoal(s)) return <PocketForm />
  const { goal_limit } = planOf(s)
  const plus = s.plans.find((p) => p.code === 'plus')!
  return (
    <>
      <PageHeader title="New pocket" back="/pockets" />
      <div className="grid items-center gap-10 md:grid-cols-2">
        <div>
          <h2 className="title text-3xl">You have used your {goal_limit === 1 ? 'one active pocket' : `${goal_limit} active pockets`}</h2>
          <p className="mt-3 max-w-[52ch] text-muted">{plus.name} gives you unlimited pockets for {inr(plus.price)} a month, simulated. Or complete or archive a pocket you no longer need. Your existing pockets and savings are not affected.</p>
          <div className="mt-7 flex flex-wrap gap-3"><ButtonLink to="/plus" size="lg">See Plus</ButtonLink><ButtonLink to="/pockets" size="lg" variant="secondary">Manage pockets</ButtonLink></div>
        </div>
        <div aria-hidden className="grid grid-cols-3 gap-3">{(['headphones', 'suitcase', 'road'] as const).map((k) => <Picture key={k} kind={k} percent={0} className="pocket-md aspect-[2/3]" />)}</div>
      </div>
    </>
  )
}

export function EditPocket() {
  const { id } = useParams()
  const goal = useSnap().goals.find((g) => g.id === id)
  if (!goal || goal.status === 'archived') return <Navigate to="/pockets" replace />
  return <PocketForm goal={goal} />
}

function PocketForm({ goal }: { goal?: Goal }) {
  const s = useSnap()
  const plus = isPlus(s)
  const navigate = useNavigate()
  const [key] = useState(newKey)
  const [f, setF] = useState({
    name: goal?.name ?? '', target: goal ? String(goal.target_amount) : '', category: goal?.category ?? ('Technology' as Category),
    description: goal?.description ?? '', date: goal?.target_date ?? addDays(todayKey(), 180), cover: goal?.cover ?? COVER_FOR.Technology,
    image: goal?.cover_image ?? null as string | null, theme: goal?.theme ?? ('emerald' as GoalTheme), initial: '',
  })
  const [coverPicked, setCoverPicked] = useState(!!goal)
  const [imageError, setImageError] = useState('')
  const [tried, setTried] = useState(false)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { run, busy, error } = useAction(goal ? 'update_goal' : 'create_goal', { success: goal ? 'Changes saved' : `${f.name.trim()} created` })

  const target = Number(f.target)
  const initial = Number(f.initial)
  const min = s.settings.min_goal_target
  const shown = target > 0 ? Math.min(100, ((goal?.saved_amount ?? initial) / target) * 100) : 0
  const errs = {
    name: f.name.trim() ? null : 'Give the pocket a name.',
    target: !(target >= min) ? `Set a target of at least ${inr(min)}.` : goal && target < goal.saved_amount ? `The target cannot be below the ${inr(goal.saved_amount)} already saved.` : null,
    date: f.date > todayKey() || f.date === goal?.target_date ? null : 'Choose a date after today.',
    initial: initial > s.wallet.unallocated ? `You have ${inr(s.wallet.unallocated)} unallocated.` : target > 0 && initial > target ? 'This is more than the target.' : null,
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (Object.values(errs).some(Boolean)) return
    const fields = {
      p_name: f.name, p_target: target, p_category: f.category, p_description: f.description, p_target_date: f.date,
      p_cover: f.cover, p_cover_image: f.image, p_theme: f.theme,
    }
    const r = await run(goal ? { p_goal: goal.id, ...fields } : { ...fields, p_initial: initial, p_key: key })
    if (r) navigate(`/pockets/${r.goal_id}`, { replace: true })
  }

  return (
    <>
      <PageHeader title={goal ? `Edit ${goal.name}` : 'New pocket'} back={goal ? `/pockets/${goal.id}` : '/pockets'} />
      <form onSubmit={submit} noValidate className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-20">
        <div className="space-y-7">
          <Field label="Goal name" error={tried ? errs.name : null}>{(p) => <Input {...p} maxLength={60} placeholder="PS5, Goa trip, new laptop" value={f.name} onChange={(e) => set('name', e.target.value)} />}</Field>
          <div className="grid gap-7 sm:grid-cols-2">
            <Field label="Target amount" error={tried ? errs.target : null}>{(p) => <AmountInput {...p} value={f.target} onChange={(v) => set('target', v)} />}</Field>
            <Field label="Target date" error={tried ? errs.date : null}>{(p) => <Input {...p} type="date" min={addDays(todayKey(), 1)} value={f.date} onChange={(e) => set('date', e.target.value)} />}</Field>
          </div>
          <Field label="Category">
            {(p) => <Select {...p} value={f.category} onChange={(e) => {
              const c = e.target.value as Category
              setF((x) => ({ ...x, category: c, cover: coverPicked ? x.cover : COVER_FOR[c] }))
            }}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}
          </Field>
          <Field label="Description (optional)">{(p) => <Textarea {...p} maxLength={280} value={f.description} onChange={(e) => set('description', e.target.value)} />}</Field>

          <fieldset>
            <legend className="mb-3 font-medium">Cover</legend>
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
              {COVERS.map((c) => (
                <button key={c} type="button" aria-label={COVER_NAMES[c]} aria-pressed={!f.image && f.cover === c} onClick={() => { setCoverPicked(true); setF((x) => ({ ...x, cover: c, image: null })) }}
                  className={cx('pocket-md overflow-hidden transition-[box-shadow,scale] duration-150 active:scale-96', !f.image && f.cover === c && 'ring-3 ring-accent-mark ring-offset-3 ring-offset-bg')}>
                  <Picture kind={c} small className="aspect-square w-full" />
                </button>
              ))}
              <label className={cx('pocket-md relative grid aspect-square place-items-center overflow-hidden focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent-text', f.image ? 'ring-3 ring-accent-mark ring-offset-3 ring-offset-bg' : 'border-2 border-dashed border-edge text-muted hover:text-fg')}>
                {f.image ? <img src={f.image} alt="Your photo" className="absolute inset-0 size-full object-cover" /> : <span className="grid place-items-center gap-1 text-xs font-medium"><ImagePlus className="size-5" aria-hidden />Photo</span>}
                <input type="file" accept="image/*" className="sr-only" aria-label="Upload a cover photo" onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  try { set('image', await toDataUrl(file, 800, 1000)); setImageError('') } catch (err) { setImageError((err as Error).message) }
                }} />
              </label>
            </div>
            {f.image && <Button variant="quiet" size="sm" className="mt-3 -ml-4" icon={<X className="size-4" aria-hidden />} onClick={() => set('image', null)}>Remove photo</Button>}
            {imageError && <p role="alert" className="mt-2 text-sm text-bad">{imageError}</p>}
          </fieldset>

          <fieldset>
            <legend className="mb-3 font-medium">Theme{!plus && ' (Plus)'}</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(THEMES) as GoalTheme[]).map((t) => {
                const locked = !plus && t !== 'emerald' && t !== goal?.theme
                return (
                  <button key={t} type="button" aria-pressed={f.theme === t} disabled={locked} onClick={() => set('theme', t)}
                    className={cx('flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors duration-150', f.theme === t ? 'bg-fg text-bg' : 'bg-secondary not-disabled:hover:bg-secondary-hover disabled:text-muted')}>
                    {THEMES[t].tint && <span aria-hidden className="size-3.5 rounded-full" style={{ background: THEMES[t].tint }} />}{THEMES[t].name}{locked && <Lock className="size-3.5" aria-label="Plus only" />}
                  </button>
                )
              })}
            </div>
          </fieldset>

          {!goal && (
            <Field label="Initial allocation (optional)" error={errs.initial} hint={`${inr(s.wallet.unallocated)} unallocated. You can also add savings later.`}>
              {(p) => <AmountInput {...p} value={f.initial} onChange={(v) => set('initial', v)} />}
            </Field>
          )}
          <FormError>{error?.message}</FormError>
          <Button type="submit" size="lg" busy={busy} className="w-full sm:w-auto">{goal ? 'Save changes' : 'Create Goal'}</Button>
        </div>

        <aside aria-label="Preview" className="hidden lg:sticky lg:top-28 lg:block">
          <div className="pocket-lg relative aspect-[4/5] overflow-hidden">
            <Picture kind={f.cover} theme={f.theme} image={f.image} percent={shown} gauge className="absolute! inset-0" />
            <div className={cx('relative p-6', headInk(f.cover, shown, f.image))}>
              <p className="title line-clamp-2 text-3xl break-words">{f.name || 'Your goal'}</p>
              <p className="tnum mt-1.5 text-lg"><span className="font-semibold">{inr(goal?.saved_amount ?? initial)}</span> / {inr(target || 0)}</p>
            </div>
          </div>
          <p className="mt-4 text-center text-muted">The picture turns real as you save.</p>
        </aside>
      </form>
    </>
  )
}

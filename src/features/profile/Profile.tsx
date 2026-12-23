import { Award, Camera, ChevronRight, CircleHelp, Gift, Info, KeyRound, Lock, LogOut, RotateCcw, Sparkle, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CoinMark } from '@/components/brand/Logo'
import { Avatar } from '@/components/layout/Avatar'
import { Picture } from '@/components/brand/Picture'
import { List, PageHeader, Section } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { Field, FormError, Input, Toggle } from '@/components/ui/Field'
import { useFeedback } from '@/components/ui/Feedback'
import { Confirm, Sheet } from '@/components/ui/Sheet'
import { Badge, IconTile } from '@/components/ui/States'
import { backend, passwordProblem, toAppError } from '@/lib/backend'
import { useAction, useSnap } from '@/lib/data'
import { cx, num } from '@/lib/format'
import { isPlus, planOf } from '@/lib/goals'
import { toDataUrl } from '@/lib/images'
import { badges } from '@/lib/insights'
import { useSession } from '@/lib/session'
import type { AppTheme, PrefKey, Profile as ProfileData } from '@/lib/types'
import { PasswordField } from '../auth/Auth'

const prefs: [PrefKey, string, string][] = [
  ['savings', 'Savings and Auto Save', 'Completed goals and skipped schedules'], ['rewards', 'Rewards', 'Milestones, challenges and DreamCoins'],
  ['payments', 'Payments and cashback', 'Demo payments, refunds and cashback'], ['deals', 'Deals', 'Offers you activate'], ['reminders', 'Saving reminders', 'A nudge when your streak is at risk'],
]

export function Profile() {
  const s = useSnap()
  const p = s.profile
  const { refresh } = useSession()
  const { toast } = useFeedback()
  const [sheet, setSheet] = useState<'edit' | 'password' | 'reset' | 'logout' | null>(null)
  const [leaving, setLeaving] = useState(false)
  const save = useAction('update_profile', { toastError: true })
  const reset = useAction('reset_demo', { success: 'Demo data is back to its original state' })
  // Each save sends the whole profile, so build it on the last one sent. Two quick changes must not undo each other.
  const latest = useRef(p)
  useEffect(() => { latest.current = p }, [p])
  const update = (over: Partial<ProfileData>) => {
    const n = latest.current = { ...latest.current, ...over }
    return save.run({ p_name: n.full_name, p_avatar: n.avatar_url, p_theme: n.theme, p_prefs: n.notification_prefs })
  }
  const close = () => setSheet(null)
  // Switches move at once and settle on whatever was actually saved.
  const [draft, setDraft] = useState<ProfileData['notification_prefs'] | null>(null)
  const shown = draft ?? p.notification_prefs
  const setPref = async (k: PrefKey, on: boolean) => {
    const next = { ...shown, [k]: on }
    setDraft(next)
    await update({ notification_prefs: next })
    setDraft(null)
  }
  return (
    <>
      <PageHeader title="Profile" />
      <div className="mb-14 flex flex-wrap items-center gap-x-6 gap-y-5 lg:mb-20">
        <label className="relative rounded-full focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent-text">
          <Avatar name={p.full_name} src={p.avatar_url} className="size-24 lg:size-28" />
          <span className="absolute right-0 bottom-0 grid size-9 place-items-center rounded-full border-3 border-bg bg-accent text-accent-ink"><Camera className="size-4" strokeWidth={2.2} aria-hidden /></span>
          <input type="file" accept="image/*" className="sr-only" aria-label="Change profile picture" onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try { if (await update({ avatar_url: await toDataUrl(f, 256, 256) })) toast('Profile picture updated') } catch (err) { toast((err as Error).message, 'bad') }
          }} />
        </label>
        <div className="min-w-0 flex-1 basis-52"><h2 className="title text-3xl wrap-break-word">{p.full_name}</h2><p className="mt-1 truncate text-muted">{s.user.email ?? 'Demo visitor'}</p>
          {s.user.is_demo && <Badge className="mt-2.5">Demo account</Badge>}</div>
        <Button variant="secondary" onClick={() => setSheet('edit')}>Edit</Button>
      </div>

      <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="min-w-0 space-y-14">
          <List>
            <NavRow to="/plus" icon={Sparkle} label="Subscription" value={planOf(s).name} />
            <NavRow to="/coins" art={<CoinMark className="size-6" />} label="DreamCoins" value={num(s.coins)} />
            <NavRow to="/rewards" icon={Gift} label="Rewards and history" value={`${s.redemptions.length}`} />
          </List>
          <Section title="Notifications">
            <List>{prefs.map(([k, label, hint]) => <Toggle key={k} label={label} hint={hint} checked={shown[k]} disabled={save.busy} onChange={(v) => void setPref(k, v)} />)}</List>
          </Section>
          <List>
            {s.user.email && <ActionRow icon={KeyRound} label="Change password" onClick={() => setSheet('password')} />}
            <NavRow to="/help" icon={CircleHelp} label="Help and support" />
            <NavRow to="/about" icon={Info} label="About DreamPocket" />
            {s.user.is_demo && <ActionRow icon={RotateCcw} label="Reset demo data" onClick={() => { reset.clearError(); setSheet('reset') }} />}
            <ActionRow icon={LogOut} label="Log out" onClick={() => setSheet('logout')} danger />
          </List>
        </div>

        <div className="min-w-0 space-y-14">
          <Section title="Theme"><ThemePicker value={p.theme} onChange={(theme) => void update({ theme })} /></Section>
          <Section title="Badges">
            <List>
              {badges(s).map((b) => (
                <div key={b.name} className="flex items-center gap-4 py-4">
                  <IconTile icon={b.earned ? Award : Lock} good={b.earned} />
                  <div className="min-w-0 flex-1"><p className={cx('font-semibold', !b.earned && 'text-muted')}>{b.name}</p><p className="text-sm text-muted">{b.earned ? 'Earned' : b.how}{b.plus && !b.earned && !isPlus(s) ? '. Plus only' : ''}</p></div>
                </div>
              ))}
            </List>
          </Section>
        </div>
      </div>

      <Sheet open={sheet === 'edit'} onClose={close} title="Edit profile"><EditForm name={p.full_name} email={s.user.email} photo={!!p.avatar_url} busy={save.busy} onSave={async (over) => { if (await update(over)) { toast('Profile saved'); close() } }} /></Sheet>
      <Sheet open={sheet === 'password'} onClose={close} title="Change password"><PasswordForm email={s.user.email ?? ''} onDone={() => { toast('Password changed'); close() }} /></Sheet>
      <Confirm open={sheet === 'reset'} onClose={close} title="Reset demo data?" action="Reset" busy={reset.busy} error={reset.error?.message} danger
        body="Your changes to this demo account will be removed, and it will return to a ₹10,000 wallet with three pockets." onConfirm={async () => { if (await reset.run()) close() }} />
      <Confirm open={sheet === 'logout'} onClose={close} title="Log out?" action="Log out" busy={leaving} body="Your pockets and history will be here when you come back."
        onConfirm={async () => { setLeaving(true); try { await backend.signOut(); await refresh() } catch (e) { toast(toAppError(e).message, 'bad') } finally { setLeaving(false) } }} />
    </>
  )
}

const themes: [AppTheme, string][] = [['midnight', 'Midnight'], ['black', 'Black'], ['daylight', 'Daylight']]
/** Each preview is a small piece of the app, painted by the theme it stands for. */
function ThemePicker({ value, onChange }: { value: AppTheme; onChange: (t: AppTheme) => void }) {
  return (
    <div role="group" aria-label="Theme" className="grid grid-cols-3 gap-3 lg:gap-4">
      {themes.map(([id, name]) => {
        const on = id === value
        return (
          <button key={id} type="button" aria-pressed={on} onClick={() => onChange(id)} className="group rounded-2xl text-center font-semibold outline-offset-4 transition-[scale] duration-150 active:scale-[0.97]">
            <span aria-hidden data-theme={id} className={cx('block rounded-2xl bg-bg p-3 text-left text-fg inset-ring inset-ring-line', on && 'ring-3 ring-accent-mark ring-offset-3 ring-offset-bg')}>
              <span className="display block text-xl before:content-['₹10k']" />
              <span className="mt-2.5 block h-3.5 w-3/5 rounded-full bg-accent" />
              <span className="mt-3 grid grid-cols-2 gap-1.5"><Picture kind="console" percent={35} small className="pocket-sm aspect-[3/4]" /><Picture kind="coast" percent={60} small className="pocket-sm aspect-[3/4]" /></span>
            </span>
            <span className={cx('mt-3 block', !on && 'text-muted group-hover:text-fg')}>{name}</span>
          </button>
        )
      })}
    </div>
  )
}

const rowClass = 'row-link flex min-h-16 w-full items-center gap-4 py-3 text-left'
function NavRow({ to, icon: Icon, art, label, value }: { to: string; icon?: LucideIcon; art?: ReactNode; label: string; value?: string }) {
  return <Link to={to} className={rowClass}>{Icon ? <Icon className="size-6 text-muted" strokeWidth={1.7} aria-hidden /> : art}<span className="flex-1 text-lg font-semibold">{label}</span>{value && <span className="text-muted">{value}</span>}<ChevronRight className="size-5 text-muted" aria-hidden /></Link>
}
function ActionRow({ icon: Icon, label, onClick, danger }: { icon: LucideIcon; label: string; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={rowClass}><Icon className={cx('size-6', danger ? 'text-bad' : 'text-muted')} strokeWidth={1.7} aria-hidden /><span className={cx('flex-1 text-lg font-semibold', danger && 'text-bad')}>{label}</span></button>
}

function EditForm({ name: initial, email, photo, busy, onSave }: { name: string; email: string | null; photo: boolean; busy: boolean; onSave: (p: Partial<ProfileData>) => void }) {
  const [name, setName] = useState(initial)
  const [drop, setDrop] = useState(false)
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave({ full_name: name, ...(drop ? { avatar_url: null } : {}) }) }}>
      <Field label="Name" error={name.trim() ? null : 'Enter your name.'}>{(p) => <Input {...p} maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      {email && <Field label="Email" hint="Used to log in. It cannot be changed in this prototype.">{(p) => <Input {...p} value={email} readOnly className="text-muted" />}</Field>}
      {photo && <Toggle label="Remove profile picture" checked={drop} onChange={setDrop} />}
      <Button type="submit" size="lg" className="w-full" busy={busy}>Save changes</Button>
    </form>
  )
}

function PasswordForm({ email, onDone }: { email: string; onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form noValidate className="space-y-4" onSubmit={async (e) => {
      e.preventDefault()
      setTried(true)
      if (!current || passwordProblem(next)) return
      setBusy(true)
      setError('')
      try { await backend.changePassword(email, current, next); onDone() } catch (err) { setError(toAppError(err).message) } finally { setBusy(false) }
    }}>
      <PasswordField label="Current password" value={current} onChange={setCurrent} error={tried && !current ? 'Enter your current password.' : null} />
      <PasswordField isNew label="New password" value={next} onChange={setNext} error={tried ? passwordProblem(next) : null} hint="At least 8 characters, with a letter and a number." />
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" busy={busy}>Change password</Button>
    </form>
  )
}

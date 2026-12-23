import { Eye, EyeOff, MailCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Wordmark } from '@/components/brand/Logo'
import { Picture } from '@/components/brand/Picture'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Field, FormError, Input } from '@/components/ui/Field'
import { backend, passwordProblem, toAppError } from '@/lib/backend'
import { useSession } from '@/lib/session'
import type { AccountUser } from '@/lib/types'
import { useDemo } from './useDemo'

const emailProblem = (v: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : 'Enter an email address like name@example.com.')

function Frame({ title, sub, children }: { title: string; sub: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="mx-auto flex w-full max-w-md flex-col px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-10 lg:pt-8">
        <Link to="/welcome" className="self-start rounded-lg text-xl"><Wordmark /></Link>
        <div className="flex flex-1 flex-col justify-center py-10">
          <h1 className="display text-5xl">{title}</h1>
          <p className="mt-4 mb-9 text-lg text-muted">{sub}</p>
          {children}
        </div>
      </div>
      <aside className="sticky top-0 hidden h-dvh p-4 lg:block">
        <Picture kind="coast" percent={62} rise className="h-full rounded-[2rem]" />
        <p className="display absolute inset-x-14 top-16 text-center text-[clamp(2.5rem,4.2vw,4.5rem)] text-balance text-white">Save for what matters. Spend with purpose.</p>
      </aside>
    </div>
  )
}

function PasswordField({ label = 'Password', value, onChange, error, hint, isNew }: { label?: string; value: string; onChange: (v: string) => void; error?: string | null; hint?: string; isNew?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <div className="relative">
          <Input {...p} type={show ? 'text' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'} value={value} onChange={(e) => onChange(e.target.value)} className="pr-12" />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-[0.875rem] text-muted hover:text-fg">
            {show ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
          </button>
        </div>
      )}
    </Field>
  )
}

function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try { await work() } catch (e) { setError(toAppError(e).message) } finally { setBusy(false) }
  }
  return { busy, error, submit }
}

export function Login({ admin }: { admin?: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const { busy, error, submit } = useSubmit()
  const demo = useDemo()
  const { refresh } = useSession()
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/home'

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (emailProblem(email) || !password) return
    void submit(async () => {
      await backend.signIn(email, password)
      // Checked before the session is announced, so a customer never passes through this page into the app.
      if (admin && (await backend.rpc<AccountUser | null>('get_me'))?.role !== 'admin') {
        await backend.signOut()
        throw toAppError({ code: 'P0001', message: 'This account does not have admin access.' })
      }
      const me = await refresh()
      navigate(me?.role === 'admin' ? '/admin' : from, { replace: true })
    })
  }
  return (
    <Frame title={admin ? 'Admin login' : 'Log in'} sub={admin ? 'For DreamPocket staff accounts.' : 'Pick up where you left off.'}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Email" error={tried ? emailProblem(email) : null}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <PasswordField value={password} onChange={setPassword} error={tried && !password ? 'Enter your password.' : null} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" busy={busy} className="w-full">Log in</Button>
      </form>
      {backend.sendPasswordReset && (resetSent
        ? <p role="status" className="mt-4 text-muted">If {email} has an account, a reset link is on its way.</p>
        : <Button variant="quiet" className="mt-2" onClick={() => {
          setTried(true)
          if (!emailProblem(email)) void submit(async () => { await backend.sendPasswordReset!(email); setResetSent(true) })
        }}>Email me a reset link</Button>)}
      {!admin && <>
        <p className="mt-8 text-muted">New here? <Link to="/signup" className="font-semibold text-accent-text underline-offset-4 hover:underline">Create an account</Link></p>
        <Button variant="secondary" className="mt-4" busy={demo.busy} onClick={demo.start}>Explore Demo</Button>
        <FormError>{demo.error}</FormError>
      </>}
    </Frame>
  )
}

export function SignUp() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const { busy, error, submit } = useSubmit()
  const { refresh } = useSession()
  const navigate = useNavigate()
  const nameError = name.trim() ? null : 'Enter your name.'

  if (confirm) {
    return (
      <Frame title="Check your email" sub={`We sent a confirmation link to ${email}. Open it on this device to finish.`}>
        <MailCheck className="mb-6 size-9 text-accent-text" strokeWidth={1.6} aria-hidden />
        <ButtonLink to="/login" variant="secondary">Back to log in</ButtonLink>
      </Frame>
    )
  }
  return (
    <Frame title="Create your account" sub="An email and password is all it takes. No KYC, no bank details.">
      <form noValidate className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (nameError || emailProblem(email) || passwordProblem(password)) return
        void submit(async () => {
          const { confirmEmail } = await backend.signUp({ name, email, password })
          if (confirmEmail) return setConfirm(true)
          await refresh()
          navigate('/home', { replace: true })
        })
      }}>
        <Field label="Full name" error={tried ? nameError : null}>
          {(p) => <Input {...p} autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Email" error={tried ? emailProblem(email) : null}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <PasswordField isNew value={password} onChange={setPassword} error={tried ? passwordProblem(password) : null} hint="At least 8 characters, with a letter and a number." />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" busy={busy} className="w-full">Create account</Button>
      </form>
      <p className="mt-8 text-muted">Already have an account? <Link to="/login" className="font-semibold text-accent-text underline-offset-4 hover:underline">Log in</Link></p>
      {backend.mode === 'local' && <p className="mt-3 text-sm text-muted">This prototype stores accounts in this browser only. Use a password you do not use elsewhere.</p>}
    </Frame>
  )
}

/** Landing page for Supabase password-reset emails. */
export function ResetPassword() {
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const { busy, error, submit } = useSubmit()
  const { me, refresh } = useSession()
  const navigate = useNavigate()
  // `tried` keeps the form in place while a saved password moves on to Home.
  if (!me || !(tried || backend.recovering?.())) {
    return me
      ? <Frame title="This link is not active" sub="Reset links work once and expire. You are signed in, so you can change your password in Profile."><ButtonLink to="/profile">Go to Profile</ButtonLink></Frame>
      : <Frame title="This link is not active" sub="Reset links work once and expire. Request a new one from the log in page."><ButtonLink to="/login">Go to log in</ButtonLink></Frame>
  }
  return (
    <Frame title="Set a new password" sub={`For ${me.email}.`}>
      <form noValidate className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        setTried(true)
        if (!passwordProblem(password)) void submit(async () => { await backend.setNewPassword!(password); await refresh(); navigate('/home', { replace: true }) })
      }}>
        <PasswordField isNew label="New password" value={password} onChange={setPassword} error={tried ? passwordProblem(password) : null} hint="At least 8 characters, with a letter and a number." />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" busy={busy} className="w-full">Save password</Button>
      </form>
    </Frame>
  )
}
export { PasswordField }

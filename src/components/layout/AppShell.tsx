import { motion } from 'framer-motion'
import { Bell, House, Layers, Moon, ReceiptText, ScanLine, Sun, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAction, useSnap } from '@/lib/data'
import { cx } from '@/lib/format'
import { rememberPlus } from '@/lib/plusPrice'
import { applyTheme, oppositeTheme } from '@/lib/theme'
import { Wordmark } from '../brand/Logo'
import { IconButton } from '../ui/Button'
import { ErrorBoundary } from '../ui/States'
import { Avatar } from './Avatar'

const primary: [string, string, LucideIcon][] = [
  ['/home', 'Home', House], ['/pockets', 'Pockets', Layers], ['/pay', 'Pay', ScanLine], ['/history', 'History', ReceiptText], ['/profile', 'Profile', UserRound],
]
const extra: [string, string][] = [['/rewards', 'Rewards'], ['/deals', 'Deals']]
const foot: [string, string][] = [...extra, ['/challenges', 'Challenges'], ['/insights', 'Insights'], ['/plus', 'Membership'], ['/help', 'Help'], ['/about', 'About']]

const topLink = ({ isActive }: { isActive: boolean }) => cx('flex h-11 items-center rounded-full px-4 font-semibold transition-colors duration-150', isActive ? 'bg-accent-wash text-accent-text' : 'text-muted hover:text-fg')

export function AppShell({ children }: { children: ReactNode }) {
  const s = useSnap()
  const { pathname } = useLocation()
  // Left in place on logout, so the signed-out pages keep the look you chose.
  useEffect(() => applyTheme(s.profile.theme), [s.profile.theme])
  // The public site has no account to read prices from, so it shows the last ones seen here.
  const plus = s.plans.find((p) => p.code === 'plus')
  useEffect(() => { if (plus) rememberPlus({ price: plus.price, rate: plus.coin_multiplier }) }, [plus])

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-full bg-accent px-5 py-2.5 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      <header className="sticky top-0 z-30 hidden bg-bg lg:block">
        <div className="mx-auto flex h-20 max-w-[76rem] items-center px-10">
          <Link to="/home" className="mr-7 rounded-lg text-xl"><Wordmark /></Link>
          <nav aria-label="Main" className="flex">{primary.map(([to, label]) => <NavLink key={to} to={to} className={topLink}>{label}</NavLink>)}</nav>
          <span aria-hidden className="mx-3 h-5 w-px bg-line" />
          <nav aria-label="Rewards and deals" className="flex">{extra.map(([to, label]) => <NavLink key={to} to={to} className={topLink}>{label}</NavLink>)}</nav>
          <div className="ml-auto flex items-center gap-0.5">
            <ThemeSwitch />
            <BellLink />
            <Link to="/profile" aria-label="Your profile" className="ml-1.5 grid size-11 place-items-center rounded-full"><Avatar name={s.profile.full_name} src={s.profile.avatar_url} className="size-10" /></Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-[76rem] flex-1 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] lg:px-10 lg:pt-6">
        <motion.div key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}><ErrorBoundary>{children}</ErrorBoundary></motion.div>
      </main>

      <footer className="mx-auto mt-16 w-full max-w-[76rem] px-5 pb-32 lg:mt-24 lg:px-10 lg:pb-12">
        <div className="flex flex-col gap-5 border-t border-line pt-7 lg:flex-row lg:items-baseline lg:justify-between">
          <nav aria-label="More" className="flex flex-wrap gap-x-6 gap-y-1">{foot.map(([to, label]) => <Link key={to} to={to} className="rounded py-1.5 font-medium text-muted transition-colors duration-150 hover:text-fg">{label}</Link>)}</nav>
          <p className="text-sm text-muted">Simulation only. DreamPocket does not hold or move real money.</p>
        </div>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
          {primary.map(([to, label, Icon]) => (
            <li key={to}>
              <NavLink to={to} className={({ isActive }) => cx('flex h-18 flex-col items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 -outline-offset-4', isActive ? 'text-accent-text' : 'text-muted')}>
                {({ isActive }) => <>
                  {/* Pay is the one thing here you do rather than visit, so it gets the pocket. */}
                  <span data-tile className={cx('grid h-7 w-11 place-items-center transition-colors duration-150', to === '/pay' && cx('pocket-sm', isActive ? 'bg-accent text-accent-ink' : 'bg-fg text-bg'))}>
                    <Icon className={to === '/pay' ? 'size-4.5' : 'size-6'} strokeWidth={isActive || to === '/pay' ? 2.1 : 1.7} aria-hidden />
                  </span>{label}
                </>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}

export function ThemeSwitch() {
  const { profile: p } = useSnap()
  const save = useAction('update_profile', { toastError: true })
  const next = oppositeTheme(p.theme)
  return (
    <IconButton label={next === 'daylight' ? 'Use the light theme' : 'Use the dark theme'} disabled={save.busy}
      onClick={() => save.run({ p_name: p.full_name, p_avatar: p.avatar_url, p_theme: next, p_prefs: p.notification_prefs })}>
      {next === 'daylight' ? <Sun className="size-5.5" strokeWidth={1.8} aria-hidden /> : <Moon className="size-5.5" strokeWidth={1.8} aria-hidden />}
    </IconButton>
  )
}

export function BellLink() {
  const unread = useSnap().notifications.filter((n) => !n.read_at).length
  return (
    <Link to="/notifications" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} className="relative grid size-11 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-lift hover:text-fg">
      <Bell className="size-5.5" strokeWidth={1.8} aria-hidden />
      {unread > 0 && <span aria-hidden className="absolute top-0.5 right-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-bg bg-accent px-0.5 text-[0.6875rem] leading-none font-bold text-accent-ink">{unread}</span>}
    </Link>
  )
}

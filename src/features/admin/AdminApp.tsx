import { Coins, CreditCard, Gift, Layers, LayoutDashboard, LogOut, ReceiptText, Tag, Target, Users, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router'
import { Wordmark } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'
import { useFeedback } from '@/components/ui/Feedback'
import { Badge } from '@/components/ui/States'
import { backend, toAppError } from '@/lib/backend'
import { AdminProvider } from '@/lib/data'
import { cx } from '@/lib/format'
import { useSession } from '@/lib/session'
import { NotFound } from '../profile/NotFound'
import { ChallengesAdmin, OffersAdmin, RewardsAdmin } from './Catalogue'
import { CoinsAdmin, PlansAdmin } from './Config'
import { Overview, PocketsAdmin, TransactionsAdmin, UsersAdmin } from './Records'

const nav: [string, string, LucideIcon][] = [
  ['/admin', 'Overview', LayoutDashboard], ['/admin/users', 'Users', Users], ['/admin/pockets', 'Pockets', Layers], ['/admin/transactions', 'Transactions', ReceiptText],
  ['/admin/offers', 'Offers and cashback', Tag], ['/admin/rewards', 'Vouchers', Gift], ['/admin/coins', 'Milestones and coins', Coins],
  ['/admin/challenges', 'Challenges', Target], ['/admin/plans', 'Plans', CreditCard],
]

export function AdminApp() {
  const { me, refresh } = useSession()
  const { toast } = useFeedback()
  const { pathname } = useLocation()
  useEffect(() => { document.getElementById('admin-nav')?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [pathname])
  const logout = <Button variant="secondary" size="sm" icon={<LogOut className="size-4" aria-hidden />} onClick={async () => { try { await backend.signOut(); await refresh() } catch (e) { toast(toAppError(e).message, 'bad') } }}>Log out</Button>
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <aside className="lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-line lg:px-5 lg:py-8">
        <div className="flex items-center justify-between px-5 pt-4 lg:px-4 lg:pt-0"><span className="flex items-center gap-2"><Wordmark className="text-base sm:text-lg lg:text-base" /><Badge>Admin</Badge></span><span className="lg:hidden">{logout}</span></div>
        <nav id="admin-nav" aria-label="Admin" className="no-scrollbar mt-4 flex gap-1 overflow-x-auto border-b border-line px-4 pb-3 lg:mt-8 lg:flex-col lg:border-0 lg:px-0">
          {nav.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => cx('flex h-11 shrink-0 items-center gap-3 rounded-full px-4 font-semibold transition-colors duration-150', isActive ? 'bg-accent-wash text-accent-text' : 'text-muted hover:bg-lift hover:text-fg')}>
              <Icon className="size-5" strokeWidth={1.8} aria-hidden />{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto hidden px-4 lg:block"><p className="mb-3 truncate text-sm text-muted">{me?.email}</p>{logout}</div>
      </aside>
      <main className="mx-auto w-full max-w-[76rem] min-w-0 px-5 py-8 lg:px-8 lg:py-12 xl:px-10">
        <AdminProvider>
          <Routes>
            <Route index element={<Overview />} />
            <Route path="users" element={<UsersAdmin />} />
            <Route path="pockets" element={<PocketsAdmin />} />
            <Route path="transactions" element={<TransactionsAdmin />} />
            <Route path="offers" element={<OffersAdmin />} />
            <Route path="rewards" element={<RewardsAdmin />} />
            <Route path="coins" element={<CoinsAdmin />} />
            <Route path="challenges" element={<ChallengesAdmin />} />
            <Route path="plans" element={<PlansAdmin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AdminProvider>
      </main>
    </div>
  )
}

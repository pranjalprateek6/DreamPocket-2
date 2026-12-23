import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { AppShell } from './components/layout/AppShell'
import { PageSkeleton } from './components/ui/States'
import { Login, ResetPassword, SignUp } from './features/auth/Auth'
import { Onboarding } from './features/auth/Onboarding'
import { useWide } from './features/site/useWide'
import { BootFailed, Splash } from './features/auth/Splash'
import { Home } from './features/home/Home'
import { NotFound } from './features/profile/NotFound'
import { SnapshotProvider } from './lib/data'
import { useSession } from './lib/session'

const page = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) => lazy(async () => ({ default: (await load())[name] }))
const Pockets = page(() => import('./features/pockets/Pockets'), 'Pockets')
const NewPocket = page(() => import('./features/pockets/PocketForm'), 'NewPocket')
const EditPocket = page(() => import('./features/pockets/PocketForm'), 'EditPocket')
const PocketDetail = page(() => import('./features/pockets/PocketDetail'), 'PocketDetail')
const Pay = page(() => import('./features/pay/Pay'), 'Pay')
const History = page(() => import('./features/history/History'), 'History')
const Profile = page(() => import('./features/profile/Profile'), 'Profile')
const Help = page(() => import('./features/profile/Info'), 'Help')
const About = page(() => import('./features/profile/Info'), 'About')
const Rewards = page(() => import('./features/rewards/Rewards'), 'Rewards')
const Coins = page(() => import('./features/rewards/Coins'), 'Coins')
const Deals = page(() => import('./features/deals/Deals'), 'Deals')
const DealDetail = page(() => import('./features/deals/DealDetail'), 'DealDetail')
const CashbackTracker = page(() => import('./features/deals/Cashback'), 'CashbackTracker')
const Challenges = page(() => import('./features/challenges/Challenges'), 'Challenges')
const Plus = page(() => import('./features/plus/Plus'), 'Plus')
const Insights = page(() => import('./features/plus/Insights'), 'Insights')
const Notifications = page(() => import('./features/notifications/Notifications'), 'Notifications')
const Site = page(() => import('./features/site/Site'), 'Site')
const AdminApp = page(() => import('./features/admin/AdminApp'), 'AdminApp')

/** A phone opens with three short screens, like an app. Anything wider gets the website, which a phone can also reach at /tour. */
function Welcome() {
  return useWide() ? <Suspense fallback={null}><Site /></Suspense> : <Onboarding />
}
/** Customer area. Admin accounts are kept out of it, and customers are kept out of /admin. */
function CustomerArea() {
  const { me } = useSession()
  const location = useLocation()
  if (!me) return <Navigate to="/welcome" replace state={{ from: location.pathname + location.search }} />
  if (me.role === 'admin') return <Navigate to="/admin" replace />
  return (
    <SnapshotProvider>
      <AppShell><Suspense fallback={<PageSkeleton />}><Outlet /></Suspense></AppShell>
    </SnapshotProvider>
  )
}
function AdminArea() {
  const { me } = useSession()
  if (!me) return <Navigate to="/admin/login" replace />
  if (me.role !== 'admin') return <NotFound />
  return <Suspense fallback={<PageSkeleton />}><AdminApp /></Suspense>
}
function SignedOutOnly() {
  const { me } = useSession()
  const from = (useLocation().state as { from?: string } | null)?.from
  return me ? <Navigate to={me.role === 'admin' ? '/admin' : from ?? '/home'} replace /> : <Outlet />
}

export function App() {
  const { status, me, retry } = useSession()
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname])

  if (status === 'failed') return <BootFailed onRetry={retry} />
  return (
    <Splash ready={status === 'ready'}>
      <Routes>
        <Route index element={<Navigate to={me ? '/home' : '/welcome'} replace />} />
        <Route element={<SignedOutOnly />}>
          <Route path="welcome" element={<Welcome />} />
          <Route path="login" element={<Login />} />
          <Route path="signup" element={<SignUp />} />
          <Route path="admin/login" element={<Login admin />} />
        </Route>
        <Route path="tour" element={<Suspense fallback={null}><Site /></Suspense>} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="admin/*" element={<AdminArea />} />
        <Route element={<CustomerArea />}>
          <Route path="home" element={<Home />} />
          <Route path="pockets" element={<Pockets />} />
          <Route path="pockets/new" element={<NewPocket />} />
          <Route path="pockets/:id" element={<PocketDetail />} />
          <Route path="pockets/:id/edit" element={<EditPocket />} />
          <Route path="pay" element={<Pay />} />
          <Route path="history" element={<History />} />
          <Route path="profile" element={<Profile />} />
          <Route path="rewards" element={<Rewards />} />
          <Route path="coins" element={<Coins />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<DealDetail />} />
          <Route path="cashback" element={<CashbackTracker />} />
          <Route path="challenges" element={<Challenges />} />
          <Route path="plus" element={<Plus />} />
          <Route path="insights" element={<Insights />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="help" element={<Help />} />
          <Route path="about" element={<About />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Splash>
  )
}

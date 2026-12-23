import { ArrowLeft } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { cx } from '@/lib/format'
import { IconButton } from '../ui/Button'

/** Page title row. `back` is where to go if this page was opened directly. */
export function PageHeader({ title, sub, back, action }: { title: string; sub?: ReactNode; back?: string; action?: ReactNode }) {
  const navigate = useNavigate()
  const { key } = useLocation()
  useEffect(() => {
    document.title = `${title} | DreamPocket`
    return () => { document.title = 'DreamPocket' }
  }, [title])
  return (
    <header className="mb-8 lg:mb-10">
      {/* Pulled out so the arrow itself, not its touch area, lines up with the page edge. */}
      {back && <IconButton label="Back" className="-mt-2 mb-2 -ml-2.5" onClick={() => (key === 'default' ? navigate(back) : navigate(-1))}><ArrowLeft className="size-6" aria-hidden /></IconButton>}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-5">
        <div className="min-w-0"><h1 className="display text-[2.5rem] wrap-break-word lg:text-[3.5rem]">{title}</h1>
          {sub && <p className="mt-3 max-w-[56ch] text-muted lg:text-lg">{sub}</p>}</div>
        {action && <div className="flex min-h-10 items-center lg:min-h-14">{action}</div>}
      </div>
    </header>
  )
}

export function Section({ title, to, linkLabel = 'See all', children, className }: { title: string; to?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-4 flex items-baseline justify-between gap-4 lg:mb-5">
        <h2 className="title text-2xl">{title}</h2>
        {to && <Link to={to} aria-label={`${linkLabel}: ${title}`} className="-my-2 rounded-md py-2 font-semibold whitespace-nowrap text-accent-text underline-offset-4 hover:underline">{linkLabel}</Link>}
      </div>
      {children}
    </section>
  )
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) =>
  <div className={cx('panel', className)}>{children}</div>

/** A plain list on the page itself. Lines keep the rows apart, so it needs no box. */
export const List = ({ className, children }: { className?: string; children: ReactNode }) =>
  <div className={cx('divide-y divide-line border-y border-line', className)}>{children}</div>

/** Label and value rows, used in summaries. */
export function Rows({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cx('divide-y divide-line', className)}>
      {items.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-6 py-3.5">
          <dt className="shrink-0 text-muted">{k}</dt><dd className="tnum min-w-0 text-right font-semibold break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

import { CircleAlert, type LucideIcon } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { cx } from '@/lib/format'
import { HollowPocket } from '../brand/Picture'
import { Button } from './Button'

export function IconTile({ icon: Icon, good, className }: { icon: LucideIcon; good?: boolean; className?: string }) {
  return (
    <span aria-hidden data-tile className={cx('grid size-12 shrink-0 place-items-center rounded-full', good ? 'bg-accent-wash text-accent-text' : 'bg-lift text-fg', className)}>
      <Icon className="size-[42%]" strokeWidth={1.8} />
    </span>
  )
}

/** Nothing in it yet, so it is drawn as an empty pocket. */
export function EmptyState({ icon: Icon, title, body, action, className }: { icon: LucideIcon; title: string; body: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center px-6 py-14 text-center', className)}>
      <HollowPocket className="pocket-md grid! h-24 w-20 place-items-center text-muted"><Icon className="size-7" strokeWidth={1.6} aria-hidden /></HollowPocket>
      <p className="title mt-6 text-xl">{title}</p>
      <p className="mt-1.5 max-w-[38ch] text-muted">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
/** One quiet line, where a whole empty state would be too much. */
export const Nothing = ({ children }: { children: ReactNode }) => <p className="border-y border-line py-5 text-muted">{children}</p>

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center px-6 text-center">
      <CircleAlert className="size-8 text-bad" strokeWidth={1.6} aria-hidden />
      <p className="title mt-4 text-2xl">This page could not load</p>
      <p className="mt-2 text-muted">{message}</p>
      <Button className="mt-6" onClick={onRetry}>Try again</Button>
    </div>
  )
}

/** Keeps one broken page from taking the whole app down. Give it a key so it clears on navigation. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <ErrorState message="Something went wrong while showing it. Your demo data is safe." onRetry={() => window.location.reload()} />
  }
}

const Block = ({ className }: { className: string }) => <div className={cx('animate-pulse bg-raised', className)} />
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="mx-auto w-full max-w-[76rem] px-5 pt-8 lg:px-10">
      <Block className="h-12 w-56 rounded-xl" />
      <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Block key={i} className="pocket aspect-[2/3]" />)}</div>
    </div>
  )
}

const tones = {
  good: 'bg-accent-wash text-accent-text', warn: 'bg-warn/12 text-warn', bad: 'bg-bad/12 text-bad', plain: 'bg-lift text-fg',
}
export type Tone = keyof typeof tones
export const Badge = ({ tone = 'plain', children, className }: { tone?: Tone; children: ReactNode; className?: string }) => (
  <span className={cx('inline-flex h-6.5 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap', tones[tone], className)}>{children}</span>
)

import type { ReactNode } from 'react'
import { cx } from '@/lib/format'
import type { ObjectKind } from '@/lib/objects'
import { TallPicture } from '../brand/Picture'

/** A voucher: what it is good for on the stub, two notches where it tears, and the terms beside it. */
export function Ticket({ kind, dim, children, className }: { kind: ObjectKind; dim?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cx('ticket flex', className)}>
      <TallPicture kind={kind} percent={dim ? 0 : 100} small className="w-(--stub) shrink-0" />
      <div className="relative min-w-0 flex-1">
        <span aria-hidden className="absolute inset-y-4 -left-px border-l-2 border-dashed border-bg" />
        {children}
      </div>
    </div>
  )
}

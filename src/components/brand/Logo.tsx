import type { ReactNode } from 'react'
import { cx } from '@/lib/format'

/** The one shape that belongs to DreamPocket. `public/logo.svg` draws the same mark. */
export const POCKET_PATH = 'M5.5 4h21A2.5 2.5 0 0 1 29 6.500V16.500A11.500 11.500 0 0 1 17.500 28h-3A11.500 11.500 0 0 1 3 16.500V6.500A2.500 2.500 0 0 1 5.500 4z'

/** A pocket, part full. */
export function LogoMark({ className, level = 0.52 }: { className?: string; level?: number }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d={POCKET_PATH} fill="var(--fg)" />
      <path d={POCKET_PATH} fill="var(--brand)" style={{ clipPath: `inset(${(1 - level) * 100}% 0 0 0)` }} />
    </svg>
  )
}
export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cx('title inline-flex items-center gap-[0.4em] leading-none', className)}><LogoMark className="size-[1.35em]" />DreamPocket</span>
)

/** A silver coin. Points are never shown in emerald, so they cannot be mistaken for money. */
export function CoinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="11" fill="var(--hue-coins)" />
      <circle cx="12" cy="12" r="8" fill="none" stroke="var(--bg)" strokeWidth="1.5" opacity=".55" />
      <path d="M8.500 8.500h7v3.500a3.500 3.500 0 0 1-7 0z" fill="var(--bg)" />
    </svg>
  )
}

/** An amount of DreamCoins, with the coin standing in for a currency sign. */
export const Coins = ({ children, className }: { children: ReactNode; className?: string }) =>
  <span className={cx('tnum inline-flex items-center gap-1.5 font-semibold', className)}><CoinMark className="size-[1.1em] shrink-0" />{children}</span>

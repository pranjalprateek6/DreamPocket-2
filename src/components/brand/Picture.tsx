import type { CSSProperties, ReactNode } from 'react'
import { cx } from '@/lib/format'
import { percent as percentOf, THEMES } from '@/lib/goals'
import { isObject, levelAt, objectArt, type ObjectKind } from '@/lib/objects'
import type { Goal, GoalTheme } from '@/lib/types'

const vars = (v: Record<`--${string}`, string | number>) => v as CSSProperties
const inkOf = (i: 'white' | 'ink') => (i === 'white' ? 'text-white' : 'text-ink')
const kindOf = (k: string): ObjectKind => (isObject(k) ? k : 'orbit')
/** The browser picks the copy that fits the frame, and leaves pictures further down the page until they are near. */
const load = { loading: 'lazy', sizes: 'auto, 24rem' } as const
// Your own photo fills from edge to edge, because nobody knows where the thing in it starts.
const PHOTO = { floor: 0, top: 1 }

/** Which text colour to use in the space above the object. */
export const headInk = (kind: string, percent: number, image?: string | null) => {
  if (image) return 'text-white'
  const art = objectArt(kindOf(kind))
  return inkOf(percent >= 100 ? art.real : art.cast)
}

interface Props {
  kind: string; image?: string | null; theme?: GoalTheme
  /** How much of it is real yet. A deal or a voucher is always at 100. */
  percent?: number
  /** A small square crop, for thumbnails. */
  small?: boolean
  /** Fill up from empty when the picture first appears. */
  rise?: boolean
  /** Follow the value at once instead of easing to it. */
  live?: boolean
  /** Draw the level line and its tag. */
  gauge?: boolean
  /** Milestones to mark on the right edge, like a measuring jug. */
  marks?: number[]
  className?: string; children?: ReactNode; style?: CSSProperties
}

/**
 * The picture of what a pocket is for. It starts as a plain cast and turns into the real thing from the floor up as money goes in,
 * so the picture is also the progress bar.
 */
export function Picture({ kind, image, theme = 'emerald', percent = 100, small, rise, live, gauge, marks, className, children, style }: Props) {
  const art = objectArt(kindOf(kind), small)
  const span = image ? PHOTO : art
  const p = Math.max(0, Math.min(100, percent))
  const at = (v: number) => span.floor + (span.top - span.floor) * (v / 100)
  const tint = image ? undefined : THEMES[theme].tint
  const cast = image ? 'text-white' : inkOf(art.cast)
  const real = image ? 'text-white' : inkOf(art.real)
  const img = 'absolute inset-0 size-full object-cover'
  // A finished picture that will not move never shows its cast, so it is not loaded.
  const still = p === 100 && !gauge && !live && !rise
  return (
    <span className={cx('picture', rise && 'picture-rise', live && 'picture-live', className)} style={{ ...vars({ '--level': levelAt(span, p) }), background: image ? 'var(--lift)' : art.wall[p < 100 ? 0 : 1], ...style }}>
      <span className={small ? 'absolute inset-0' : 'picture-stage'} aria-hidden>
        {!still && <span className="picture-layer">
          <img src={image ?? art.castSrc} srcSet={image ? undefined : art.castSet} {...load} alt="" decoding="async" className={cx(img, image && 'opacity-55 brightness-75 contrast-75 grayscale')} />
          {tint && <span className="picture-tint" style={{ background: tint }} />}
        </span>}
        <span className="picture-layer picture-real">
          <img src={image ?? art.realSrc} srcSet={image ? undefined : art.realSet} {...load} alt="" decoding="async" className={img} />
          {tint && !small && <span className="picture-tint" style={{ background: tint, maskImage: `url(${art.backSrc})` }} />}
        </span>
      </span>
      {image && !small && <span aria-hidden className="absolute inset-x-0 top-0 h-2/5 bg-linear-to-b from-black/70 to-transparent" />}
      {marks?.map((m) => (
        <span key={m} aria-hidden style={vars({ '--mark': at(m) })} className={cx('at-mark absolute right-0 h-0.5 translate-y-1/2 bg-current', m % 50 ? 'w-3' : 'w-5', p >= m ? real : cast)} />
      ))}
      {gauge && p > 0 && p < 100 && <span aria-hidden className={cx('at-level absolute inset-x-0 h-0.5 translate-y-1/2 bg-current', cast)} />}
      {gauge && (
        <span style={vars({ '--mark': at(p) })} className="at-mark tnum absolute right-3 inline-flex h-7 translate-y-1/2 items-center rounded-full bg-white px-2.5 text-sm font-semibold text-ink transition-[bottom] duration-[1100ms] ease-settle">
          {Math.floor(p)}%<span className="sr-only"> completed</span>
        </span>
      )}
      {children}
    </span>
  )
}

export const GoalPicture = ({ goal, percent, ...rest }: { goal: Pick<Goal, 'cover' | 'cover_image' | 'theme' | 'saved_amount' | 'target_amount'> } & Omit<Props, 'kind' | 'image' | 'theme'>) =>
  <Picture kind={goal.cover} image={goal.cover_image} theme={goal.theme} percent={percent ?? percentOf(goal)} {...rest} />

/** The first or last row of a picture, drawn out as far as the frame needs. The studio backdrop is plain there, so no join shows. */
const Backdrop = ({ src, edge }: { src: string; edge: 'top' | 'bottom' }) =>
  <span className="-mx-3 -my-2 flex-1 blur-[5px]" style={{ background: `url(${src}) ${edge} / 100% 6000% no-repeat` }} />

/** An object in a frame taller than its picture: always whole, with more backdrop above it, or on both sides. */
export function TallPicture({ kind, percent = 100, foot, small, className }: { kind: ObjectKind; percent?: 0 | 100; foot?: boolean; small?: boolean; className?: string }) {
  const art = objectArt(kind, small)
  const src = percent ? art.realSrc : art.castSrc
  return (
    <span aria-hidden className={cx('flex flex-col overflow-hidden', className)} style={{ background: art.wall[percent ? 1 : 0] }}>
      <Backdrop src={src} edge="top" />
      <img src={src} srcSet={percent ? art.realSet : art.castSet} {...load} alt="" decoding="async" className={cx('relative min-h-0 w-full max-w-none object-cover object-bottom', small ? 'aspect-square object-center' : 'aspect-[4/5]')} />
      {!foot && <Backdrop src={src} edge="bottom" />}
    </span>
  )
}

/** A pocket in a list. */
export const GoalThumb = ({ goal, className }: { goal: Goal; className?: string }) =>
  <GoalPicture goal={goal} small className={cx('pocket-sm size-12 shrink-0', className)} />

/** A shop, deal or voucher in a list. Merchants are illustrative, so they get an object from their trade and never a logo. */
export const ObjectThumb = ({ kind, className }: { kind: ObjectKind; className?: string }) =>
  <Picture kind={kind} small className={cx('size-12 shrink-0 rounded-xl', className)} />

/** The Unallocated pocket: the same shape with nothing in it yet. */
export const HollowPocket = ({ className, children }: { className?: string; children?: ReactNode }) =>
  <span className={cx('relative block border-2 border-dashed border-edge', className)}>{children}</span>

import { cx } from '@/lib/format'

export function Avatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  if (src) return <img src={src} alt="" className={cx('shrink-0 rounded-full bg-lift object-cover', className)} />
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
  // Drawn by CSS, so the initials are decoration rather than part of a link's text.
  return <span aria-hidden data-initials={initials} className={cx('@container grid shrink-0 place-items-center rounded-full bg-secondary font-semibold text-fg before:text-[length:36cqw] before:leading-none before:content-[attr(data-initials)]', className)} />
}

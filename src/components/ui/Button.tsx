import { LoaderCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cx } from '@/lib/format'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover not-aria-busy:disabled:bg-lift not-aria-busy:disabled:text-faint',
  secondary: 'bg-secondary text-fg hover:bg-secondary-hover disabled:opacity-45',
  quiet: 'text-accent-text hover:bg-accent-wash disabled:opacity-45',
  danger: 'bg-secondary text-bad hover:bg-secondary-hover disabled:opacity-45',
}
const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-sm gap-1.5',
  md: 'h-12 px-5.5 gap-2',
  lg: 'h-14 px-7 gap-2 text-lg',
}
const look = (v: Variant, s: Size, className?: string) => cx(
  'relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold font-stretch-[106%] whitespace-nowrap transition-[background-color,color,opacity,scale] duration-150 active:scale-96 disabled:pointer-events-none',
  variants[v], sizes[s], className)

interface Props extends Omit<ComponentProps<'button'>, 'children'> {
  variant?: Variant
  size?: Size
  busy?: boolean
  icon?: ReactNode
  children: ReactNode
}
export function Button({ variant = 'primary', size = 'md', busy, icon, children, className, disabled, type = 'button', ...rest }: Props) {
  return (
    <button type={type} disabled={disabled || busy}
      aria-busy={busy || undefined} className={look(variant, size, className)} {...rest}>
      {busy ? <LoaderCircle className="size-4.5 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'primary', size = 'md', icon, className, children, ...rest }:
  LinkProps & { variant?: Variant; size?: Size; icon?: ReactNode }) {
  return <Link className={look(variant, size, className)} {...rest}>{icon}{children}</Link>
}

export function IconButton({ label, className, children, ...rest }: Omit<ComponentProps<'button'>, 'children'> & { label: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label}
      className={cx('relative grid size-11 shrink-0 place-items-center rounded-full text-muted transition-[background-color,color,scale] duration-150 hover:bg-lift hover:text-fg active:scale-96', className)} {...rest}>
      {children}
    </button>
  )
}

import { ChevronDown, Search } from 'lucide-react'
import { useId, type ComponentProps, type ReactNode } from 'react'
import { cx } from '@/lib/format'

// 16px text, because phones zoom the page when a smaller field takes focus.
const shell = 'rounded-[0.875rem] border border-edge bg-card text-[1rem] transition-[border-color,box-shadow] duration-150 hover:border-control'
const box = cx(shell, 'w-full px-4 text-fg placeholder:text-faint focus:border-accent-text focus:ring-1 focus:ring-accent-text focus:outline-none aria-invalid:border-bad')

export function Field({ label, hint, error, children, className }:
  { label: string; hint?: ReactNode; error?: string | null; className?: string; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode }) {
  const id = useId()
  const note = error || hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-medium">{label}</label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cx('mt-1.5 text-sm', error ? 'text-bad' : 'text-muted')}>{note}</p>}
    </div>
  )
}
export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input className={cx(box, 'h-13', className)} {...p} />
export const SearchInput = ({ className, ...p }: ComponentProps<'input'>) => (
  <div className={cx('relative', className)}>
    <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" strokeWidth={1.7} aria-hidden />
    <Input type="search" className="rounded-full pl-12" {...p} />
  </div>
)
export const Textarea = ({ className, ...p }: ComponentProps<'textarea'>) => <textarea className={cx(box, 'min-h-24 py-3', className)} {...p} />
export const Select = ({ className, ...p }: ComponentProps<'select'>) => (
  <div className="relative">
    <select className={cx(box, 'h-13 cursor-pointer appearance-none pr-11', className)} {...p} />
    <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-muted" strokeWidth={1.7} aria-hidden />
  </div>
)

/** Money entry. Keeps the raw text so partial input like "12." is not fought with. The big one is set like a price, on a single line. */
export function AmountInput({ value, onChange, big, className, ...p }:
  Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void; big?: boolean }) {
  return (
    <div className={cx(big
      ? 'display flex items-center border-b-2 border-edge pb-2 text-[clamp(3rem,13vw,4.5rem)] transition-colors duration-150 focus-within:border-accent-text has-aria-invalid:border-bad'
      : cx(shell, 'flex h-13 items-center px-4 focus-within:border-accent-text focus-within:ring-1 focus-within:ring-accent-text has-aria-invalid:border-bad'), className)}>
      <span aria-hidden className={cx('text-muted', !big && 'mr-1', big && value && 'text-fg')}>₹</span>
      <input inputMode="decimal" autoComplete="off" value={value} placeholder="0"
        onChange={(e) => {
          const v = e.target.value.replace(/[^\d.]/g, '')
          if (/^\d{0,9}(\.\d{0,2})?$/.test(v)) onChange(v)
        }}
        className="w-full min-w-0 bg-transparent placeholder:text-faint focus:outline-none" {...p} />
    </div>
  )
}

export function Toggle({ label, hint, checked, onChange, disabled }:
  { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="relative flex min-h-14 items-center justify-between gap-4 py-2.5">
      <span><span className="block font-medium">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
      <input type="checkbox" role="switch" className="peer absolute inset-y-0 right-0 z-1 m-0 w-12 cursor-pointer appearance-none opacity-0 disabled:cursor-default" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="h-7 w-12 shrink-0 rounded-full bg-control p-0.75 transition-colors peer-checked:bg-accent-mark peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-text peer-disabled:opacity-50 peer-checked:[&>span]:translate-x-5 peer-checked:[&>span]:bg-accent-ink">
        <span className="block size-5.5 rounded-full bg-white shadow-sm transition-[translate,background-color] duration-200" />
      </span>
    </label>
  )
}

export function Chips<T extends string>({ label, options, value, onChange, wrap }:
  { label: string; options: readonly (T | { value: T; label: string })[]; value: T; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cx('flex gap-2', wrap ? 'flex-wrap' : 'no-scrollbar -mx-5 overflow-x-auto px-5 py-0.5 lg:mx-0 lg:flex-wrap lg:px-0')}>
      {options.map((o) => {
        const opt = typeof o === 'string' ? { value: o, label: o } : o
        const on = opt.value === value
        return (
          <button key={opt.value} type="button" aria-pressed={on} onClick={() => onChange(opt.value)}
            className={cx('h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-[background-color,color,scale] duration-150 active:scale-96',
              on ? 'bg-fg text-bg' : 'bg-secondary text-fg hover:bg-secondary-hover')}>
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

export const FormError = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="rounded-[0.875rem] bg-bad/12 px-4 py-3">{children}</p> : null

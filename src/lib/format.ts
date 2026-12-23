const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
const paise = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const num = (n: number) => whole.format(n)
export const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Number.isInteger(n) ? whole.format(Math.abs(n)) : paise.format(Math.abs(n))}`
export const signed = (n: number) => (n > 0 ? '+' : '') + inr(n)
export const compactInr = (n: number) => {
  const trim = (v: number) => String(Math.round(v * 10) / 10)
  if (n >= 1e7) return `₹${trim(n / 1e7)}Cr`
  if (n >= 1e5) return `₹${trim(n / 1e5)}L`
  if (n >= 1e4) return `₹${trim(n / 1e3)}K`
  return inr(n)
}

const IST = 'Asia/Kolkata'
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: IST })
/** Calendar day in India as YYYY-MM-DD, matching how the database counts days. */
export const dayKey = (d: string | Date) => dayFmt.format(new Date(d))
export const todayKey = () => dayKey(new Date())
export const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5)

const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('en-IN', { timeZone: IST, ...o })
  return (d: string | Date) => f.format(new Date(d))
}
export const shortDate = fmt({ day: 'numeric', month: 'short' })
export const fullDate = fmt({ day: 'numeric', month: 'short', year: 'numeric' })
export const time = fmt({ hour: 'numeric', minute: '2-digit' })
export const dateTime = (d: string) => `${fullDate(d)}, ${time(d)}`

export function relativeDay(d: string) {
  const diff = daysBetween(dayKey(d), todayKey())
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return fullDate(d)
}
export function ago(d: string) {
  const mins = Math.round((Date.now() - Date.parse(d)) / 6e4)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  const days = daysBetween(dayKey(d), todayKey())
  if (days === 0) return `${Math.round(mins / 60)} hr ago`
  if (days === 1) return 'Yesterday'
  return days < 7 ? `${days} days ago` : shortDate(d)
}
export const daysLeft = (d: string) => {
  const n = daysBetween(todayKey(), dayKey(d))
  return n < 0 ? 'Ended' : n === 0 ? 'Ends today' : n === 1 ? '1 day left' : `${n} days left`
}
export const plural = (n: number, one: string, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

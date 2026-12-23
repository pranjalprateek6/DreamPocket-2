import { useId, useRef, useState } from 'react'
import { compactInr, cx, inr } from '@/lib/format'

export interface Point { x: string; label: string; value: number }

function niceMax(v: number) {
  if (v <= 0) return 100
  const step = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => m >= v)!
}

function TableView({ title, points }: { title: string; points: Point[] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit cursor-pointer rounded text-muted hover:text-fg">View as table</summary>
      <div className="mt-2 max-h-56 overflow-y-auto">
        <table className="tnum w-full"><caption className="sr-only">{title}</caption><tbody>
          {points.map((p) => <tr key={p.x} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-normal text-muted">{p.label}</th><td className="text-right">{inr(p.value)}</td></tr>)}
        </tbody></table>
      </div>
    </details>
  )
}

function Tip({ at, point }: { at: number; point: Point }) {
  return (
    <div className="pointer-events-none absolute -top-1 z-10 -translate-y-full rounded-xl pop px-3 py-1.5 text-sm whitespace-nowrap"
      style={{ left: `${at}%`, transform: `translate(${at < 20 ? 0 : at > 80 ? -100 : -50}%, -100%)` }}>
      <span className="block font-semibold">{inr(point.value)}</span><span className="text-muted">{point.label}</span>
    </div>
  )
}

/** Arrow keys move the reading point, so the chart works without a mouse. */
const keys = (n: number, set: React.Dispatch<React.SetStateAction<number | null>>) => (e: React.KeyboardEvent) => {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  set((i) => Math.max(0, Math.min(n - 1, (i ?? (d > 0 ? -1 : n)) + d)))
}

/** One balance over time. Steps, because a balance holds between transactions. */
export function LineChart({ title, points, color = 'var(--accent-mark)', height = 200 }: { title: string; points: Point[]; color?: string; height?: number }) {
  const [on, setOn] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  const max = niceMax(Math.max(...points.map((p) => p.value)))
  const t = points.map((p) => Date.parse(p.x))
  const span = t.at(-1)! - t[0] || 1
  const X = (i: number) => ((t[i] - t[0]) / span) * 100
  const Y = (v: number) => 100 - (v / max) * 100
  const line = points.map((p, i) => (i === 0 ? `M0 ${Y(p.value)}` : `H${X(i)}V${Y(p.value)}`)).join('')
  const pick = (clientX: number) => {
    const r = box.current!.getBoundingClientRect()
    const at = ((clientX - r.left) / r.width) * 100
    setOn(points.reduce((best, _, i) => (Math.abs(X(i) - at) < Math.abs(X(best) - at) ? i : best), 0))
  }
  const last = on ?? points.length - 1
  return (
    <figure aria-labelledby={id}>
      <figcaption id={id} className="mb-5 font-medium">{title}</figcaption>
      <div className="flex gap-3">
        <div className="tnum flex w-11 shrink-0 flex-col justify-between text-right text-xs text-muted" style={{ height }} aria-hidden><span>{compactInr(max)}</span><span>{compactInr(max / 2)}</span><span>₹0</span></div>
        <div ref={box} tabIndex={0} role="img" aria-label={`${title}. ${points[last].label}: ${inr(points[last].value)}. Use the left and right arrow keys to read values.`}
          className="relative flex-1 touch-pan-y rounded" style={{ height }} onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)} onPointerLeave={() => setOn(null)} onBlur={() => setOn(null)} onKeyDown={keys(points.length, setOn)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            {[0, 50, 100].map((y) => <path key={y} d={`M0 ${y}H100`} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
            <path d={`${line}V100H0Z`} fill={color} opacity=".1" />
            <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            {on !== null && <path d={`M${X(on)} 0V100`} stroke="var(--muted)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          </svg>
          <span aria-hidden className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg" style={{ left: `${X(last)}%`, top: `${Y(points[last].value)}%`, background: color }} />
          {on !== null && <Tip at={X(on)} point={points[on]} />}
        </div>
      </div>
      <div className="mt-2 ml-14 flex justify-between text-xs text-muted" aria-hidden><span>{points[0].label}</span><span>{points.at(-1)!.label}</span></div>
      <TableView title={title} points={points} />
    </figure>
  )
}

export function BarChart({ title, points, height = 190, labels }: { title: string; points: Point[]; height?: number; labels: string[] }) {
  const [on, setOn] = useState<number | null>(null)
  const id = useId()
  const max = niceMax(Math.max(...points.map((p) => p.value)))
  return (
    <figure aria-labelledby={id}>
      <figcaption id={id} className="mb-5 font-medium">{title}</figcaption>
      <div className="flex gap-3">
        <div className="tnum flex w-11 shrink-0 flex-col justify-between text-right text-xs text-muted" style={{ height }} aria-hidden><span>{compactInr(max)}</span><span>{compactInr(max / 2)}</span><span>₹0</span></div>
        <div tabIndex={0} role="img" aria-label={`${title}. ${on === null ? 'Use the left and right arrow keys to read values.' : `${points[on].label}: ${inr(points[on].value)}`}`} className="relative flex-1 rounded" style={{ height }}
          onPointerLeave={() => setOn(null)} onBlur={() => setOn(null)} onKeyDown={keys(points.length, setOn)}>
          {[0, 50, 100].map((y) => <span key={y} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: `${y}%` }} />)}
          <div className="absolute inset-0 flex">
            {points.map((p, i) => (
              <div key={p.x} className="flex h-full flex-1 items-end justify-center px-px" onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
                <span className={cx('w-full max-w-9 rounded-t-md bg-accent-mark transition-opacity', on !== null && on !== i && 'opacity-45')} style={{ height: `${(Math.max(0, p.value) / max) * 100}%` }} />
              </div>
            ))}
          </div>
          {on !== null && <Tip at={((on + 0.5) / points.length) * 100} point={points[on]} />}
        </div>
      </div>
      <div className="mt-2 ml-14 flex text-center text-xs text-muted" aria-hidden>{labels.map((l, i) => <span key={i} className="flex-1 whitespace-nowrap">{l}</span>)}</div>
      <TableView title={title} points={points} />
    </figure>
  )
}

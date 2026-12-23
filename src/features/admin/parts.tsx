import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { AmountInput, Field, FormError, Input, Select, Textarea, Toggle } from '@/components/ui/Field'
import { cx } from '@/lib/format'

export interface Column<T> { head: string; cell: (row: T) => ReactNode; right?: boolean }

export function DataTable<T>({ caption, rows, columns, rowKey, empty }: { caption: string; rows: T[]; columns: Column<T>[]; rowKey: (r: T) => string; empty: string }) {
  if (!rows.length) return <p className="border-y border-line py-6 text-muted">{empty}</p>
  return (
    <div className="relative overflow-x-auto rounded-2xl bg-raised" tabIndex={0} role="region" aria-label={caption}>
      <table className="tnum w-full text-left whitespace-nowrap">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className="border-b border-line text-sm text-muted">{columns.map((c, i) => <th key={i} scope="col" className={cx('px-2.5 py-3.5 first:pl-5 last:pr-5 font-semibold', c.right && 'text-right')}>{c.head || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{rows.map((r) => <tr key={rowKey(r)}>{columns.map((c, i) => <td key={i} className={cx('px-2.5 py-3.5 first:pl-5 last:pr-5', c.right && 'text-right')}>{c.cell(r)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export type FormField<T> = {
  key: keyof T & string; label: string; hint?: string; when?: (v: T) => boolean
} & ({ type: 'text' | 'area' | 'money' | 'int' | 'date' | 'toggle' } | { type: 'select'; options: { value: string; label: string }[] })

/** Edits one catalogue record. Numbers are kept as text while typing and converted on save. */
export function RecordForm<T extends object>({ initial, fields, onSave, busy, error, submit }:
  { initial: T; fields: FormField<T>[]; onSave: (v: T) => void; busy: boolean; error?: string; submit: string }) {
  const [v, setV] = useState<T>(initial)
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(fields.filter((f) => f.type === 'money' || f.type === 'int').map((f) => [f.key, String(initial[f.key] ?? '')])))
  const shown = fields.filter((f) => !f.when || f.when(v))
  const set = (k: string, x: unknown) => setV((p) => ({ ...p, [k]: x }))
  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault()
      onSave({ ...v, ...Object.fromEntries(Object.entries(text).map(([k, x]) => [k, Number(x || 0)])) })
    }}>
      {shown.map((f) => {
        const val = v[f.key] as unknown
        if (f.type === 'toggle') return <Toggle key={f.key} label={f.label} hint={f.hint} checked={!!val} onChange={(x) => set(f.key, x)} />
        return (
          <Field key={f.key} label={f.label} hint={f.hint}>
            {(p) => f.type === 'select' ? <Select {...p} value={(val as string) ?? ''} onChange={(e) => set(f.key, e.target.value || null)}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
              : f.type === 'area' ? <Textarea {...p} value={(val as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} />
                : f.type === 'money' ? <AmountInput {...p} value={text[f.key]} onChange={(x) => setText((t) => ({ ...t, [f.key]: x }))} />
                  : f.type === 'int' ? <Input {...p} inputMode="decimal" value={text[f.key]} onChange={(e) => /^\d{0,7}(\.\d{0,2})?$/.test(e.target.value) && setText((t) => ({ ...t, [f.key]: e.target.value }))} />
                    : <Input {...p} type={f.type === 'date' ? 'date' : 'text'} required value={((val as string) ?? '').slice(0, f.type === 'date' ? 10 : undefined)} onChange={(e) => set(f.key, e.target.value)} />}
          </Field>
        )
      })}
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" busy={busy}>{submit}</Button>
    </form>
  )
}

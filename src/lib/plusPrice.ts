const KEY = 'dreampocket.plus'
export interface PlusPrice { price: number; rate: number }
const usual: PlusPrice = { price: 199, rate: 1.5 }

export function rememberPlus(p: PlusPrice) {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* Storage can be blocked. The usual price still shows. */ }
}
export function lastPlus(): PlusPrice {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PlusPrice | null
    return p && Number.isFinite(p.price) && Number.isFinite(p.rate) ? p : usual
  } catch { return usual }
}

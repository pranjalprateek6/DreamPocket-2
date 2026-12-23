import type { OfferCategory, RewardCategory } from './types'

const files = import.meta.glob<string>('../assets/objects/*.webp', { eager: true, query: '?url', import: 'default' })
const file = (name: string) => files[`../assets/objects/${name}.webp`]

/** Each object was rendered twice on one set: as a plain cast, and in its real materials. */
interface Shot {
  /** Where the object stands and where it ends, as a share of the picture's height from the bottom. */
  floor: number; top: number
  /** Which text colour reads on the space above the object, before and after it is full. Measured from the pictures; see e2e/pictures.spec.ts. */
  cast: 'white' | 'ink'; real: 'white' | 'ink'
  /** The colour of the backdrop as a cast and for real. It holds the frame until the picture has loaded. */
  wall: [string, string]
}
const shots = {
  console: { floor: 0.199, top: 0.646, cast: 'white', real: 'white', wall: ['#1f39e0', '#5c6df5'] },
  coast: { floor: 0.173, top: 0.692, cast: 'white', real: 'ink', wall: ['#d5431b', '#f47757'] },
  sneaker: { floor: 0.197, top: 0.65, cast: 'ink', real: 'ink', wall: ['#e99619', '#f6b555'] },
  laptop: { floor: 0.199, top: 0.647, cast: 'white', real: 'ink', wall: ['#5341a0', '#a498e5'] },
  headphones: { floor: 0.172, top: 0.692, cast: 'white', real: 'ink', wall: ['#2c384e', '#8f9bae'] },
  suitcase: { floor: 0.173, top: 0.693, cast: 'white', real: 'ink', wall: ['#0c6668', '#40a09b'] },
  bag: { floor: 0.172, top: 0.693, cast: 'white', real: 'ink', wall: ['#c94d74', '#ee94ab'] },
  study: { floor: 0.172, top: 0.693, cast: 'white', real: 'ink', wall: ['#8b7125', '#d4b975'] },
  shield: { floor: 0.173, top: 0.693, cast: 'ink', real: 'ink', wall: ['#a68d6b', '#ddc6a9'] },
  road: { floor: 0.172, top: 0.692, cast: 'white', real: 'ink', wall: ['#216fa3', '#77b3d8'] },
  orbit: { floor: 0.172, top: 0.692, cast: 'white', real: 'white', wall: ['#461959', '#8a5e9e'] },
  tiffin: { floor: 0.172, top: 0.693, cast: 'white', real: 'ink', wall: ['#9f270b', '#e2593a'] },
  parcel: { floor: 0.182, top: 0.68, cast: 'white', real: 'ink', wall: ['#496b37', '#a3bd81'] },
  coins: { floor: 0.209, top: 0.631, cast: 'white', real: 'white', wall: ['#091b31', '#0c2241'] },
  card: { floor: 0.193, top: 0.658, cast: 'white', real: 'ink', wall: ['#0a7357', '#18ae80'] },
} satisfies Record<string, Shot>
export type ObjectKind = keyof typeof shots

export const isObject = (k: string): k is ObjectKind => k in shots
export function objectArt(kind: ObjectKind, small?: boolean) {
  const s = small ? '-s' : ''
  // The half-size copy is a third of the memory, and enough for every card on a phone.
  const set = (name: string) => (small ? undefined : `${file(`${name}-m`)} 640w, ${file(name)} 1200w`)
  return { ...(shots[kind] as Shot), castSrc: file(`${kind}-cast${s}`), realSrc: file(`${kind}-real${s}`), backSrc: file(`${kind}-back`), castSet: set(`${kind}-cast`), realSet: set(`${kind}-real`) }
}
/** The height the picture is uncovered to when a pocket is `percent` full. */
export const levelAt = ({ floor, top }: Pick<Shot, 'floor' | 'top'>, percent: number) =>
  percent <= 0 ? 0 : percent >= 100 ? 1 : floor + (top - floor) * (percent / 100)

const BY_CATEGORY: Record<RewardCategory, ObjectKind> = {
  Electronics: 'laptop', Fashion: 'bag', Food: 'tiffin', Gaming: 'console', Travel: 'suitcase', Shopping: 'parcel', Cashback: 'coins',
}
/** What a shop or voucher is shown with. Merchants here are illustrative, so they get an object from their trade and never a logo. */
export const objectFor = (category: OfferCategory | RewardCategory | undefined, about = ''): ObjectKind =>
  /audio|headphone/i.test(about) ? 'headphones' : /sneaker|footwear|shoe/i.test(about) ? 'sneaker' : /caf[eé]|tiffin|zomato/i.test(about) ? 'tiffin' : BY_CATEGORY[category ?? 'Shopping']

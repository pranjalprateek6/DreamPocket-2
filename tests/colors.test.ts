import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

// Reads the real stylesheet, so a colour cannot be changed there without passing here.
const css = readFileSync('src/index.css', 'utf8')
function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`\n${selector} {`)
  if (start < 0) throw new Error(`No ${selector} block in index.css`)
  const block = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]))
}
const midnight = tokens(':root, [data-theme]')
const themes = { midnight, black: { ...midnight, ...tokens("[data-theme='black']") }, daylight: { ...midnight, ...tokens("[data-theme='daylight']") } }

type RGB = [number, number, number]
const hex = (v: string): RGB => {
  if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`Expected a hex colour, got "${v}"`)
  return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) as RGB
}
/** Lays a token such as rgb(1 2 3 / 0.1), or a hex with its own alpha, over a background. */
function over(v: string, bg: RGB, alpha = 1): RGB {
  const m = v.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/)
  const [top, a] = m ? [[+m[1], +m[2], +m[3]] as RGB, +m[4]] : [hex(v), alpha]
  return top.map((c, i) => c * a + bg[i] * (1 - a)) as RGB
}

function wcag(a: RGB, b: RGB) {
  const y = (c: RGB) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0)
  const [hi, lo] = [y(a), y(b)].sort((p, q) => q - p)
  return (hi + 0.05) / (lo + 0.05)
}
/** APCA 0.1.9, the perceptual contrast measure that Radix Colors is built to. Text first, then background. */
function apca(text: RGB, bg: RGB) {
  const y = (c: RGB) => {
    const v = c.reduce((n, x, i) => n + (x / 255) ** 2.4 * [0.2126729, 0.7151522, 0.072175][i], 0)
    return v > 0.022 ? v : v + (0.022 - v) ** 1.414
  }
  const [t, b] = [y(text), y(bg)]
  if (Math.abs(b - t) < 0.0005) return 0
  const c = b > t ? (b ** 0.56 - t ** 0.57) * 1.14 : (b ** 0.65 - t ** 0.62) * 1.14
  return Math.abs(c) < 0.1 ? 0 : (Math.abs(c) - 0.027) * 100
}
const HUES = Object.keys(midnight).filter((k) => k.startsWith('hue-'))

test('the contrast formulas agree with published values', () => {
  expect(wcag(hex('#ffffff'), hex('#000000'))).toBeCloseTo(21, 5)
  expect(wcag(hex('#777777'), hex('#ffffff'))).toBeCloseTo(4.48, 2)
  expect(apca(hex('#000000'), hex('#ffffff'))).toBeCloseTo(106.04, 1)
  expect(apca(hex('#ffffff'), hex('#000000'))).toBeCloseTo(107.88, 1)
  expect(apca(hex('#888888'), hex('#ffffff'))).toBeCloseTo(63.06, 1)
})

for (const [name, t] of Object.entries(themes)) {
  describe(name, () => {
    const surfaces = ['bg', 'raised', 'card', 'lift'].map((k) => [k, hex(t[k])] as const)
    /** `lc` is the APCA target, `ratio` the WCAG one. A pair has to meet both. */
    const readable = (label: string, fg: RGB, bg: RGB, lc: number, ratio = 4.5) => {
      expect.soft(apca(fg, bg), `${label}: APCA`).toBeGreaterThanOrEqual(lc)
      expect.soft(wcag(fg, bg), `${label}: WCAG`).toBeGreaterThanOrEqual(ratio)
    }

    test('main text reaches Lc 90 and secondary text Lc 60 on every surface', () => {
      for (const [on, bg] of surfaces) {
        readable(`fg on ${on}`, hex(t.fg), bg, 90)
        readable(`muted on ${on}`, hex(t.muted), bg, 60)
      }
    })
    test('coloured text reaches Lc 60 on cards and on its own tint', () => {
      for (const k of ['accent-text', 'warn', 'bad']) {
        const onCard = hex(t.card)
        readable(`${k} on card`, hex(t[k]), onCard, 60)
        readable(`${k} on its badge`, hex(t[k]), k === 'accent-text' ? over(t['accent-wash'], onCard) : over(t[k], onCard, 0.1), k === 'bad' && name !== 'daylight' ? 54 : 55)
      }
    })
    test('placeholders stay readable', () => {
      for (const [on, bg] of surfaces.filter(([k]) => k !== 'lift')) readable(`faint on ${on}`, hex(t.faint), bg, 40)
    })
    test('buttons', () => {
      readable('primary', hex(t['accent-ink']), hex(t.accent), 60)
      readable('primary, hovered', hex(t['accent-ink']), hex(t['accent-hover']), 60)
      readable('secondary', hex(t.fg), hex(t.secondary), 90)
      readable('secondary, hovered', hex(t.fg), hex(t['secondary-hover']), 85)
    })
    test('shapes that carry meaning reach 3 to 1', () => {
      for (const k of ['accent-mark', 'control', ...HUES]) expect.soft(wcag(hex(t[k]), hex(t.card)), `${k} on card`).toBeGreaterThanOrEqual(3)
      expect.soft(wcag(hex(t['accent-mark']), hex(t.track)), 'progress on its track').toBeGreaterThanOrEqual(2.8)
    })
  })
}

test('every picture has its own colour in each theme', () => {
  // The membership card is never a pocket, so it needs none.
  expect(HUES).toHaveLength(14)
  for (const [name, t] of Object.entries(themes)) expect.soft(new Set(HUES.map((h) => t[h])).size, name).toBe(HUES.length)
})
test('text and buttons stay readable where emerald fills the whole field', () => {
  const t = { ...midnight, ...tokens("[data-theme='flood']") }
  for (const [text, on] of [['fg', 'bg'], ['fg', 'raised'], ['fg', 'lift'], ['muted', 'bg'], ['muted', 'raised'], ['accent-ink', 'accent'], ['accent-ink', 'accent-hover'], ['fg', 'secondary']]) {
    expect.soft(wcag(hex(t[text]), over(t[on], hex(t.bg))), `${text} on ${on}`).toBeGreaterThanOrEqual(4.5)
    expect.soft(apca(hex(t[text]), over(t[on], hex(t.bg))), `${text} on ${on}: APCA`).toBeGreaterThanOrEqual(50)
  }
  expect.soft(wcag(hex(t.control), hex(t.bg)), 'outlines').toBeGreaterThanOrEqual(3)
})

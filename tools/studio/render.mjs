// Renders the objects in scenes.mjs with the graphics card. See DESIGN.md, "Adding an object".
// node tools/studio/render.mjs <out folder> <width> <samples> <real,cast,mask> <scene names | all>
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { scenes } from './scenes.mjs'
const here = (f) => new URL(f, import.meta.url)
const [out, size, spp, modes, ...names] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: process.env.E2E_CHANNEL ?? 'msedge', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu', '--use-angle=' + (process.env.ANGLE ?? 'vulkan')] })
const p = await b.newPage(); await p.goto(here('studio.html').href)
const core = readFileSync(here('core.glsl'), 'utf8'); console.log(await p.evaluate(() => gpu()))
const bf = out + '/bounds.json', bounds = existsSync(bf) ? JSON.parse(readFileSync(bf)) : {}
const pick = names[0] === 'all' ? scenes : names.map((n) => scenes.find((s) => s.name === n) ?? (console.log('no scene', n), null)).filter(Boolean)
for (const s of pick) {
  try {
    // Frame every object the same way: centred, on one baseline, filling the same share of the picture.
    const asp = s.aspect ?? 1.25, H0 = Math.round(540 * asp), run = (m, W, H, n, w) => p.evaluate(([c, s, m, W, H, n, w]) => shoot(c, s, m, W, H, n, w), [core, s, m, W, H, n, w])
    const Z = 1.3, m0 = (await run('mask', 540, H0, 1, [0, 0, Z])).bounds, ar = 1 / asp
    const w = (m0[3] - m0[2]) * 2 * ar * Z, h = (m0[1] - m0[0]) * 2 * Z, fit = s.fit ?? [0.74, 0.52]
    const z = Math.max(w / (2 * ar * fit[0]), h / (2 * fit[1])), cx = ((m0[2] + m0[3]) - 1) * ar * Z, lo = (m0[0] * 2 - 1) * Z
    const base = s.base ?? Math.max(0.14, (1 - h / (2 * z)) * 0.36), win = [cx, lo - (base * 2 - 1) * z, z]
    bounds[s.name] = (await run('mask', 540, H0, 1, win)).bounds
    for (const m of modes.split(',')) { const t = Date.now(), r = await run(m, +size, Math.round(+size * asp), +spp, m === 'mask' ? [...win, 1] : win); writeFileSync(`${out}/${s.name}-${m}.png`, Buffer.from(r.url.split(',')[1], 'base64')); if (process.env.V) console.log(s.name, m, Date.now() - t + 'ms', JSON.stringify(bounds[s.name]), z.toFixed(2)) }
  } catch (e) { console.log(s.name, 'FAILED', e.message.slice(0, 600)) }
}
writeFileSync(bf, JSON.stringify(bounds)); await b.close()

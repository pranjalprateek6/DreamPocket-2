import { motion, useInView, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { LogoMark, Wordmark } from '@/components/brand/Logo'
import { headInk, Picture } from '@/components/brand/Picture'
import { Rows } from '@/components/layout/Page'
import { PlanTable } from '@/components/PlanTable'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormError } from '@/components/ui/Field'
import { Ticket } from '@/components/ui/Ticket'
import { cx, inr, num } from '@/lib/format'
import { objectArt, type ObjectKind } from '@/lib/objects'
import { lastPlus } from '@/lib/plusPrice'
import { useSession } from '@/lib/session'
import { useDemo } from '../auth/useDemo'

const wrap = 'mx-auto w-full max-w-[90rem] px-5 md:px-10'
/** `beside` is for a heading that shares its row with a picture or a table. */
const H2 = ({ children, beside, className }: { children: ReactNode; beside?: boolean; className?: string }) => <h2 className={cx('display', beside ? 'text-[clamp(2.75rem,5.1vw,5.25rem)]' : 'text-[clamp(2.75rem,6.6vw,6.5rem)]', className)}>{children}</h2>
const Body = ({ children, className }: { children: ReactNode; className?: string }) => <p className={cx('max-w-[44ch] text-lg text-muted md:text-xl md:leading-normal', className)}>{children}</p>

/** The public website. */
export function Site() {
  useEffect(() => { document.title = 'DreamPocket | Save until it’s real' }, [])
  return (
    <div data-site className="overflow-x-clip">
      <Nav />
      <main id="main">
        <Hero />
        <OneBalance />
        <PayFromIt />
        <Milestones />
        <Vouchers />
        <Plans />
        <Closing />
      </main>
      <Footer />
    </div>
  )
}

const links: [string, string][] = [['#pockets', 'Pockets'], ['#pay', 'Pay'], ['#rewards', 'Rewards'], ['#plans', 'Plans']]
function Nav() {
  const { me } = useSession()
  return (
    <header className={cx(wrap, 'flex h-20 items-center gap-4 md:gap-8')}>
      <Link to="/" className="rounded-lg text-xl"><Wordmark /></Link>
      <nav aria-label="Main" className="hidden gap-7 lg:flex">{links.map(([to, label]) => <a key={to} href={to} className="rounded-md py-2 font-semibold text-muted transition-colors duration-150 hover:text-fg">{label}</a>)}</nav>
      <div className="ml-auto flex items-center gap-2">
        {me ? <ButtonLink to="/home">Open DreamPocket</ButtonLink> : <>
          <ButtonLink to="/login" variant="quiet" className="text-fg! max-sm:hidden">Log in</ButtonLink><ButtonLink to="/signup">Get started</ButtonLink></>}
      </div>
    </header>
  )
}

const dreams: { kind: ObjectKind; name: string; target: number; start: number }[] = [
  { kind: 'console', name: 'PS5', target: 50000, start: 58 },
  { kind: 'coast', name: 'Goa Trip', target: 12000, start: 86 },
  { kind: 'laptop', name: 'Laptop', target: 60000, start: 34 },
  { kind: 'sneaker', name: 'Sneakers', target: 8000, start: 100 },
  { kind: 'suitcase', name: 'Getaway', target: 25000, start: 18 },
]

function Hero() {
  const demo = useDemo()
  const { me } = useSession()
  return (
    <section className={cx(wrap, 'pt-8 md:pt-10')}>
      <h1 className="display text-[clamp(3.25rem,7.55vw,7.6rem)] md:whitespace-nowrap">Save until it’s real.</h1>
      <div className="mt-7 flex flex-col gap-7 md:mt-8 md:flex-row md:items-end md:justify-between md:gap-12">
        <Body>Split one balance into pockets for the things you want. Each one fills with colour as you save, and you can pay straight from it.</Body>
        <div className="shrink-0">
          <div className="flex flex-wrap gap-3">
            {me ? <ButtonLink to="/home" size="lg">Open DreamPocket</ButtonLink> : <>
              <ButtonLink to="/signup" size="lg">Get started</ButtonLink>
              <Button size="lg" variant="secondary" busy={demo.busy} onClick={demo.start}>Explore Demo</Button></>}
          </div>
          <FormError>{demo.error}</FormError>
        </div>
      </div>
      <div className="no-scrollbar -mx-5 mt-10 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 md:mx-0 md:grid md:grid-cols-5 md:gap-4 md:overflow-visible md:px-0 lg:gap-5">
        {dreams.map((d) => <DreamPocket key={d.kind} {...d} />)}
      </div>
      <p className="mt-5 text-muted"><span className="pointer-coarse:hidden">Drag up on a pocket to fill it. </span>Demo amounts. DreamPocket is a prototype and holds no real money.</p>
    </section>
  )
}

/** A pocket anyone can fill. The slider lies exactly over the object, so the level sits under the pointer. */
function DreamPocket({ kind, name, target, start }: (typeof dreams)[number]) {
  const [p, setP] = useState(start)
  const [held, setHeld] = useState(false)
  const { floor, top } = objectArt(kind)
  const saved = Math.round((target * p) / 100 / 100) * 100
  return (
    <div className="pocket @container relative aspect-[2/3] w-[62vw] max-w-72 shrink-0 snap-start overflow-hidden has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent-text md:w-auto md:max-w-none">
      <Picture kind={kind} percent={p} gauge rise live={held} className="absolute! inset-0" />
      <p className={cx('relative p-4 @[13rem]:p-5', headInk(kind, p))}><span className="title block text-lg @[13rem]:text-2xl">{name}</span><span className="tnum mt-1 block text-sm @[13rem]:text-base"><span className="font-semibold">{inr(saved)}</span><span className="@max-[10rem]:hidden"> / {inr(target)}</span></span></p>
      <input type="range" min={0} max={100} value={p} aria-label={`${name}, percent saved`} aria-valuetext={`${p}%, ${inr(saved)} of ${inr(target)}`}
        onChange={(e) => setP(Number(e.target.value))} onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)}
        className="fill-range absolute inset-x-0 w-full pointer-coarse:pointer-events-none" style={{ bottom: `calc(${floor} * 150cqw)`, height: `calc(${top - floor} * 150cqw)` } as CSSProperties} />
    </div>
  )
}

const parts = [
  { name: 'PS5', amount: 5000, hue: 'console', kind: 'console' }, { name: 'Goa Trip', amount: 3000, hue: 'coast', kind: 'coast' },
  { name: 'Shoes', amount: 1500, hue: 'sneaker', kind: 'sneaker' }, { name: 'Unallocated', amount: 500, hue: null, kind: null },
] as const
function OneBalance() {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, amount: 0.6 })
  const still = useReducedMotion()
  const split = seen || !!still
  return (
    <section id="pockets" className={cx(wrap, 'pt-32 md:pt-48')}>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-end lg:gap-12">
        <H2>One balance, split your way</H2>
        <Body className="lg:pb-2">Every rupee is in a pocket or waiting in Unallocated. The parts always add up, so you know what is spoken for before you spend.</Body>
      </div>
      {/* One solid block of money that comes apart into its pockets. */}
      <div ref={ref} className="mt-14 md:mt-20">
        <p className="display tnum text-[clamp(3.5rem,11vw,10rem)]">₹10,000</p>
        <div className="mt-6 flex md:mt-8" aria-hidden>
          {parts.map((x) => (
            <motion.div key={x.name} className="group min-w-9 basis-0 last:text-right" style={{ flexGrow: x.amount }} initial={false} animate={{ marginRight: split && x.hue ? 12 : 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
              <span className={cx('block h-24 pocket-md md:h-40', !x.hue && 'border-2 border-dashed border-control')} style={{ background: x.hue ? `var(--hue-${x.hue})` : undefined }} />
              <span className="mt-5 hidden whitespace-nowrap group-last:float-right lg:block"><span className="display tnum block text-2xl 2xl:text-3xl">{inr(x.amount)}</span><span className="mt-1.5 block text-lg text-muted">{x.name}</span></span>
            </motion.div>
          ))}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4 lg:sr-only">
          {parts.map((x) => <li key={x.name}><span className="display tnum block text-2xl">{inr(x.amount)}</span><span className="mt-1.5 block text-lg text-muted">{x.name}</span></li>)}
        </ul>
      </div>
    </section>
  )
}

const FULL = 60000, PRICE = 42000
function PayFromIt() {
  const ref = useRef<HTMLElement>(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.2', 'end end'] })
  const [t, setT] = useState(0)
  useMotionValueEvent(scrollYProgress, 'change', (v) => setT(Math.round(Math.max(0, Math.min(1, (v - 0.12) / 0.7)) * 100) / 100))
  const paid = PRICE * (still ? 1 : t)
  const left = FULL - paid
  return (
    <section id="pay" ref={ref} data-theme="flood" className="mt-32 bg-bg text-fg md:mt-48 lg:h-[210vh] motion-reduce:lg:h-auto">
      <div className={cx(wrap, 'grid gap-x-16 gap-y-10 py-20 md:py-28 lg:sticky lg:top-0 lg:min-h-dvh lg:grid-cols-[1.1fr_1fr] lg:content-center lg:py-12')}>
        <div className="lg:self-end">
          <H2>Pay from the pocket you filled</H2>
          <Body className="mt-7">Buy the laptop with the laptop money. That pocket goes down, and the others stay exactly where they were.</Body>
        </div>
        <div className="max-lg:order-last lg:self-start">
          <Rows className="max-w-md border-y border-line text-lg" items={[['Volt Electronics', inr(Math.round(paid / 100) * 100)], ['Left in Laptop', inr(Math.round(left / 100) * 100)]]} />
          <p className="mt-5">Simulated payment with demo amounts.</p>
        </div>
        <div aria-hidden className="flex items-end justify-center gap-3 max-lg:max-w-2xl lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:gap-4 lg:self-center">
          <Picture kind="headphones" percent={64} className="pocket aspect-[2/3] flex-[2]" />
          <Picture kind="laptop" percent={(left / FULL) * 100} live gauge className="pocket-lg aspect-[2/3] flex-[4]" />
          <Picture kind="suitcase" percent={38} className="pocket aspect-[2/3] flex-[2]" />
        </div>
      </div>
    </section>
  )
}

const steps: [number, string, string][] = [
  [10, '50', 'DreamCoins, and you are under way'], [25, '100', 'DreamCoins and your first voucher'], [50, '250', 'DreamCoins and a voucher at halfway'],
  [75, '400', 'DreamCoins on the home stretch'], [100, '1,000', 'DreamCoins and a voucher. It is yours.'],
]
function Milestones() {
  const [at, setAt] = useState(50)
  return (
    <section id="rewards" className={cx(wrap, 'pt-32 md:pt-48')}>
      <div className="grid items-center gap-12 md:grid-cols-[1fr_1.15fr] md:gap-16 lg:gap-24">
        <Picture kind="coast" percent={at} gauge marks={[10, 25, 50, 75, 100].filter((m) => m !== at)} className="pocket-lg mx-auto aspect-[4/5] w-full max-w-md md:max-w-none" />
        <div>
          <H2 beside>Rewarded all the way up</H2>
          <Body className="mt-6">Each milestone pays once per goal. Pick one to see how far along it is.</Body>
          <div role="group" aria-label="Milestones" className="mt-8 divide-y divide-line border-y border-line">
            {steps.map(([p, coins, what]) => (
              <button key={p} type="button" aria-pressed={at === p} onClick={() => setAt(p)} className="row-link flex w-full items-baseline gap-5 py-4.5 text-left">
                <span className={cx('display tnum w-[4.3ch] shrink-0 text-3xl transition-colors duration-200', at === p ? 'text-accent-text' : 'text-fg')}>{p}%</span>
                <span className={cx('text-lg transition-colors duration-200', at === p ? 'text-fg' : 'text-muted')}><span className="tnum font-semibold text-fg">{coins}</span> {what}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

const vouchers: [ObjectKind, string, string, number][] = [['tiffin', '₹100 off', 'Your next lunch order', 150], ['sneaker', '15% off', 'Sneakers, full-price pairs', 300], ['console', '₹250 credit', 'Games and controllers', 500]]
function Vouchers() {
  return (
    <section className={cx(wrap, 'pt-32 md:pt-48')}>
      <div className="grid gap-10 md:grid-cols-[1.15fr_1fr] md:items-stretch md:gap-16 lg:gap-24">
        <div className="flex flex-col justify-between gap-10">
          <div><H2 beside>Turn coins into something nice</H2>
            <Body className="mt-6">DreamCoins are promotional points for good habits. They have no cash value, and these vouchers are demos.</Body></div>
          <div className="grid gap-4">{vouchers.map(([k, value, what, cost]) => (
            <Ticket key={k} kind={k} className="min-h-28"><div className="flex h-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-5"><p><span className="title block text-2xl">{value}</span><span className="mt-1 block text-muted">{what}</span></p><p className="tnum font-semibold">{num(cost)} coins</p></div></Ticket>
          ))}</div>
        </div>
        <Picture kind="coins" className="aspect-[4/5] w-full rounded-[2rem]" />
      </div>
    </section>
  )
}

function Plans() {
  const plus = lastPlus()
  return (
    <section id="plans" data-theme="daylight" className="mt-32 bg-bg py-24 text-fg md:mt-48 md:py-36">
      <div className={cx(wrap, 'grid gap-12 md:grid-cols-[1fr_1.25fr] md:gap-16 lg:gap-24')}>
        <div>
          <H2 beside>Start with one pocket</H2>
          <Body className="mt-6">Free has everything you need to reach one goal. Plus is for when there is more than one.</Body>
          <p className="mt-6 max-w-[44ch] text-muted">Membership is simulated too, so no card is ever charged. If Plus ends, every pocket you opened stays.</p>
          <ButtonLink to="/signup" size="lg" className="mt-8">Start for free</ButtonLink>
        </div>
        <PlanTable free={{ name: 'Free', price: 0, limit: 1, rate: 1 }} plus={{ name: 'DreamPocket Plus', price: plus.price, limit: null, rate: plus.rate }} />
      </div>
    </section>
  )
}

const wall: [ObjectKind, number][] = [['orbit', 40], ['road', 100], ['study', 64], ['headphones', 100], ['shield', 30], ['bag', 100], ['suitcase', 72]]
function Closing() {
  return (
    <section className="pt-28 text-center md:pt-40">
      <div className={wrap}><H2 className="mx-auto max-w-[12ch]">What are you saving for?</H2>
        <ButtonLink to="/signup" size="lg" className="mt-9">Make a pocket</ButtonLink></div>
      <div aria-hidden className="mt-16 ml-[50%] flex w-[max(100%,72rem)] -translate-x-1/2 gap-3 md:mt-20 md:w-[112%] md:gap-5">
        {wall.map(([k, p]) => <Picture key={k} kind={k} percent={p} className="pocket aspect-[2/3] flex-1" />)}
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="pt-24 md:pt-32">
      <div className={cx(wrap, 'flex flex-col justify-between gap-8 md:flex-row')}>
        <p className="max-w-[52ch] text-muted">DreamPocket is a prototype. It does not hold, move or pay real money, connect to a bank, or ask for identity documents. Brand names inside the demo are illustrative, with no partnership.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-1">{links.map(([to, label]) => <a key={to} href={to} className="rounded-md py-1.5 font-semibold transition-colors duration-150 hover:text-accent-text">{label}</a>)}<Link to="/login" className="rounded-md py-1.5 font-semibold transition-colors duration-150 hover:text-accent-text">Log in</Link></nav>
      </div>
      <p aria-hidden className="display mt-16 flex items-center justify-center gap-[0.16em] text-[10.4vw] leading-none whitespace-nowrap select-none md:mt-24"><LogoMark className="size-[0.92em]" />DreamPocket</p>
      <div className="h-10 md:h-14" />
    </footer>
  )
}

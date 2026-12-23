import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { Wordmark } from '@/components/brand/Logo'
import { Picture } from '@/components/brand/Picture'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FormError } from '@/components/ui/Field'
import { Ticket } from '@/components/ui/Ticket'
import { cx } from '@/lib/format'
import { useDemo } from './useDemo'

const slides: { title: string; body: string; art: ReactNode }[] = [
  { title: 'Save for your dreams.', body: 'Organise money into separate savings pockets.', art: <PocketsArt /> },
  { title: 'Track every milestone.', body: 'See your goals getting closer.', art: <MilestoneArt /> },
  { title: 'Get rewarded.', body: 'Unlock vouchers, offers and cashback opportunities.', art: <RewardArt /> },
]

/** What a phone opens with: three screens, each showing the thing it talks about. */
export function Onboarding() {
  const [i, setI] = useState(0)
  const { busy, error, start } = useDemo()
  const go = (d: number) => setI((n) => Math.max(0, Math.min(slides.length - 1, n + d)))
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <Wordmark className="self-start text-xl" />
      <div className="flex flex-1 flex-col" role="region" aria-roledescription="carousel" aria-label="What DreamPocket does"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}>
        <motion.div className="relative my-6 min-h-64 flex-1 touch-pan-y" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} dragSnapToOrigin
          onDragEnd={(_, d) => { if (Math.abs(d.offset.x) > 50) go(d.offset.x < 0 ? 1 : -1) }}>
          <AnimatePresence initial={false}>
            <motion.div key={i} aria-hidden className="absolute inset-0 select-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>{slides[i].art}</motion.div>
          </AnimatePresence>
        </motion.div>
        <div aria-live="polite" className="min-h-31">
          <h1 className="display text-[2.75rem]">{slides[i].title}</h1>
          <p className="mt-3 text-lg text-muted">{slides[i].body}</p>
        </div>
        <div className="mt-4 -ml-2 flex">
          {slides.map((s, n) => (
            <button key={s.title} type="button" aria-label={`Screen ${n + 1}: ${s.title}`} aria-current={n === i || undefined} onClick={() => setI(n)} className="grid h-8 place-items-center px-2">
              <span className={cx('block h-2 rounded-full transition-[width,background-color] duration-300', n === i ? 'w-8 bg-accent-mark' : 'w-2 bg-control')} />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        <ButtonLink to="/signup" size="lg">Get Started</ButtonLink>
        <div className="grid grid-cols-2 gap-3">
          <ButtonLink to="/login" variant="secondary">Login</ButtonLink>
          <Button variant="secondary" busy={busy} onClick={start}>Explore Demo</Button>
        </div>
        <FormError>{error}</FormError>
      </div>
      <p className="mt-5 text-center text-sm text-muted">A simulation. No bank account, KYC or real money involved.</p>
    </div>
  )
}

/** Three pockets standing side by side, the outer two running off the screen. */
function PocketsArt() {
  return (
    <div className="absolute inset-y-0 left-1/2 flex w-[128%] -translate-x-1/2 items-end gap-3">
      <Picture kind="console" percent={25} rise className="pocket-lg h-[84%] flex-1" />
      <Picture kind="sneaker" percent={70} gauge rise className="pocket-lg h-full flex-[1.15]" />
      <Picture kind="suitcase" percent={45} rise className="pocket-lg h-[84%] flex-1" />
    </div>
  )
}
function MilestoneArt() {
  return <Picture kind="coast" percent={50} gauge rise marks={[10, 25, 75, 100]} className="pocket-lg mx-auto h-full max-w-full" style={{ aspectRatio: '4 / 5' }} />
}
function RewardArt() {
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl"><Picture kind="coins" className="absolute! inset-0" /><p className="relative p-5 text-white"><span className="display block text-6xl">250</span><span className="mt-1.5 block font-medium">DreamCoins for reaching 50%</span></p></div>
      <Ticket kind="console"><div className="px-6 py-6"><p className="title text-2xl">₹300 off</p><p className="mt-1 text-muted">Special gaming voucher</p></div></Ticket>
    </div>
  )
}

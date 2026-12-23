import { Link } from 'react-router'
import { GoalPicture, headInk, HollowPocket } from '@/components/brand/Picture'
import { Button } from '@/components/ui/Button'
import { LiveAmount } from '@/components/ui/Progress'
import { cx, inr } from '@/lib/format'
import { useSnap } from '@/lib/data'
import { percent } from '@/lib/goals'
import type { Goal } from '@/lib/types'

export const STATUS_LABEL = { active: 'Active', paused: 'Paused', completed: 'Completed', archived: 'Archived' } as const

/** A pocket, shown as the thing it is for. How much of the picture is real is how much is saved. */
export function PocketCard({ goal, className, rise }: { goal: Goal; className?: string; rise?: boolean }) {
  const p = percent(goal)
  return (
    <Link to={`/pockets/${goal.id}`} className={cx('pocket @container relative block aspect-[2/3] overflow-hidden outline-offset-4 transition-[scale] duration-200 active:scale-[0.98]', className)}>
      <div className={cx('relative z-1 p-4 @[13rem]:p-5', headInk(goal.cover, p, goal.cover_image))}>
        <h3 className="title line-clamp-2 text-lg break-words @[13rem]:text-2xl">{goal.name}</h3>
        {goal.status !== 'active' && <p className="mt-1.5 inline-flex h-6.5 items-center rounded-full bg-white px-2.5 text-xs font-semibold text-ink">{STATUS_LABEL[goal.status]}</p>}
        <p className="tnum mt-1 text-sm @[13rem]:text-base"><LiveAmount value={goal.saved_amount} className="font-semibold" /> / {inr(goal.target_amount)}</p>
      </div>
      {/* After the words, so a screen reader hears the name first. */}
      <GoalPicture goal={goal} gauge={goal.status !== 'archived'} rise={rise} className="absolute! inset-0" />
    </Link>
  )
}

/** What is not in a pocket yet, as a pocket with nothing in it. */
export function UnallocatedPocket({ onMove, className }: { onMove?: () => void; className?: string }) {
  const free = useSnap().wallet.unallocated
  return (
    <HollowPocket className={cx('pocket @container aspect-[2/3]', className)}>
      <span className="flex h-full flex-col justify-between p-3.5 @[13rem]:p-4.5">
        <span className="block"><h3 className="title text-lg @[13rem]:text-2xl">Unallocated</h3><span className="mt-1 block text-sm text-muted @[13rem]:text-base">Available balance</span></span>
        <LiveAmount value={free} className="display tnum block text-center text-2xl @[13rem]:text-4xl" />
        <span className="flex h-15 justify-center">{onMove && <Button variant="secondary" onClick={onMove}>Move to a pocket</Button>}</span>
      </span>
    </HollowPocket>
  )
}

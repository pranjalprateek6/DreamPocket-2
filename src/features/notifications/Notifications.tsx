import { Bell, CalendarClock, CreditCard, Gift, Layers, Tag, UserRound, type LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { List, PageHeader } from '@/components/layout/Page'
import { Button } from '@/components/ui/Button'
import { EmptyState, IconTile } from '@/components/ui/States'
import { useAction, useSnap } from '@/lib/data'
import { ago, cx } from '@/lib/format'
import type { Notice } from '@/lib/types'

const icons: Record<Notice['kind'], LucideIcon> = { savings: Layers, rewards: Gift, payments: CreditCard, deals: Tag, reminders: CalendarClock, account: UserRound }

export function Notifications() {
  const s = useSnap()
  const read = useAction('mark_notifications_read', { toastError: true })
  const navigate = useNavigate()
  const unread = s.notifications.some((n) => !n.read_at)
  return (
    <>
      <PageHeader title="Notifications" back="/home" action={unread ? <Button variant="quiet" size="sm" className="-mx-4" busy={read.busy} onClick={() => read.run({ p_id: null })}>Mark all read</Button> : undefined} />
      <div>
        {s.notifications.length ? (
          <List>
            {s.notifications.map((n) => {
              return (
                <button key={n.id} type="button" className="row-link flex w-full items-start gap-4 py-5 text-left"
                  onClick={() => { if (!n.read_at) void read.run({ p_id: n.id }); if (n.link) navigate(n.link) }}>
                  <IconTile icon={icons[n.kind]} good={!n.read_at} />
                  <span className="min-w-0 flex-1"><span className={cx('block', n.read_at ? 'text-lg font-medium' : 'text-lg font-semibold')}>{n.title}</span><span className="block text-muted">{n.body}</span><span className="mt-1 block text-sm text-muted">{ago(n.created_at)}</span></span>
                  {!n.read_at && <span className="mt-2.5 size-2.5 shrink-0 rounded-full bg-accent-mark"><span className="sr-only">Unread</span></span>}
                </button>
              )
            })}
          </List>
        ) : <EmptyState icon={Bell} title="You are up to date" body="Milestones, payments and reminders will appear here." />}
      </div>
    </>
  )
}

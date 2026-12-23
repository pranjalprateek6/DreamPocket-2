import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button, IconButton } from './Button'

/** Bottom sheet on phones, centred dialog on larger screens. Built on <dialog>, so focus is trapped and Escape closes it. */
export function Sheet({ open, onClose, title, description, children, footer }:
  { open: boolean; onClose: () => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode }) {
  return (
    <AnimatePresence>
      {open && <Panel onClose={onClose} title={title} description={description} footer={footer}>{children}</Panel>}
    </AnimatePresence>
  )
}

function Panel({ onClose, title, description, children, footer }: Omit<Parameters<typeof Sheet>[0], 'open'>) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    d.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = '' }
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent">
      <motion.div className="absolute inset-0 bg-(--scrim)" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <div className="pointer-events-none relative flex h-full items-end justify-center sm:items-center sm:p-6">
        <motion.div initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 32, opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}
          className="pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[1.75rem] pop sm:max-w-md sm:rounded-[1.75rem]">
          <header className="flex items-start justify-between gap-3 px-6 pt-6">
            <div>
              <h2 id={id} className="title text-2xl">{title}</h2>
              {description && <div className="mt-1.5 text-muted">{description}</div>}
            </div>
            <IconButton label="Close" onClick={onClose} className="-mt-2 -mr-2.5"><X className="size-5" /></IconButton>
          </header>
          {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-5">{children}</div>}
          <footer className="px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">{footer}</footer>
        </motion.div>
      </div>
    </dialog>
  )
}

export function Confirm({ open, onClose, onConfirm, title, body, action, busy, danger, error }:
  { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; action: string; busy?: boolean; danger?: boolean; error?: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} description={body}
      footer={<>
        {error && <p role="alert" className="mb-3 text-sm text-bad">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{action}</Button>
        </div>
      </>} />
  )
}

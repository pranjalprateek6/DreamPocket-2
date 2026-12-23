import { Wordmark } from '@/components/brand/Logo'
import { HollowPocket } from '@/components/brand/Picture'
import { ButtonLink } from '@/components/ui/Button'

export function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 py-8">
      <Wordmark className="self-start text-xl" />
      <div className="flex flex-1 flex-col items-start justify-center py-12">
        <HollowPocket className="pocket h-44 w-34" />
        <h1 className="display mt-9 text-5xl">There is no page here</h1>
        <p className="mt-4 text-lg text-muted">The link may be old, or the page may have moved.</p>
        <ButtonLink to="/" size="lg" className="mt-8">Go to DreamPocket</ButtonLink>
      </div>
    </div>
  )
}

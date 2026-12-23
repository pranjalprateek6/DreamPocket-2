import { useState } from 'react'
import { useNavigate } from 'react-router'
import { backend, toAppError } from '@/lib/backend'
import { useSession } from '@/lib/session'

/** Signs in to the demo account. */
export function useDemo() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { refresh } = useSession()
  const navigate = useNavigate()
  const start = async () => {
    setBusy(true)
    setError('')
    try {
      await backend.signInDemo()
      await refresh()
      navigate('/home', { replace: true })
    } catch (e) {
      setError(toAppError(e).message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, start }
}

export interface Backend {
  mode: 'local' | 'supabase'
  /** Opens the database. Rejects if storage is unavailable. */
  ready(): Promise<void>
  /** Id of the signed-in user, or null. */
  session(): Promise<string | null>
  signUp(input: { name: string; email: string; password: string }): Promise<{ confirmEmail: boolean }>
  signIn(email: string, password: string): Promise<void>
  signInDemo(): Promise<void>
  signOut(): Promise<void>
  changePassword(email: string, current: string, next: string): Promise<void>
  /** Only on Supabase: local mode cannot send email. */
  sendPasswordReset?(email: string): Promise<void>
  setNewPassword?(next: string): Promise<void>
  /** True after someone opens an emailed reset link. Being signed in is not enough to replace a password. */
  recovering?(): boolean
  rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T>
  /** Fires when another tab changes data or the session. */
  onChange(listener: () => void): () => void
}

export class AppError extends Error {
  code: string
  constructor(message: string, code = 'UNKNOWN') {
    super(message)
    this.code = code
  }
}

/** Turns a database or network failure into something a person can act on. */
export function toAppError(e: unknown): AppError {
  if (e instanceof AppError) return e
  const err = e as { message?: string; hint?: string; code?: string }
  if (err?.code === 'P0001' && err.message) return new AppError(err.message, err.hint ?? 'INVALID')
  console.error(e)
  if (err?.code === '23514') return new AppError('Some of these details are not valid. Check them and try again.', 'INVALID')
  if (/fetch|network/i.test(err?.message ?? '')) return new AppError('You appear to be offline. Check your connection and try again.', 'NETWORK')
  return new AppError('That did not go through. Nothing was changed. Try again.', 'UNKNOWN')
}

export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'Use at least 8 characters.'
  if (!/[a-z]/i.test(p) || !/\d/.test(p)) return 'Include at least one letter and one number.'
  return null
}

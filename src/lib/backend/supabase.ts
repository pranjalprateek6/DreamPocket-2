import { createClient, type AuthError } from '@supabase/supabase-js'
import { AppError, toAppError, type Backend } from './types'

export function supabaseBackend(url: string, key: string): Backend {
  const client = createClient(url, key)
  let recovering = false
  client.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') recovering = true
    if (event === 'SIGNED_OUT') recovering = false
  })

  const authError = (e: AuthError) => {
    if (e.code === 'invalid_credentials') return new AppError('That email and password do not match an account.', 'CREDENTIALS')
    if (e.code === 'user_already_exists') return new AppError('An account with this email already exists. Log in instead.', 'EXISTS')
    if (e.code === 'email_not_confirmed') return new AppError('Confirm your email first. Check your inbox for the link.', 'CONFIRM')
    if (e.code === 'anonymous_provider_disabled') return new AppError('The demo is off. Enable anonymous sign-ins in Supabase Auth settings.', 'CONFIG')
    return new AppError(e.message, e.code ?? 'AUTH')
  }
  const unwrap = <T extends { error: AuthError | null }>(r: T) => {
    if (r.error) throw authError(r.error)
    return r
  }

  return {
    mode: 'supabase',
    async ready() { await client.auth.getSession() },
    async session() { return (await client.auth.getSession()).data.session?.user.id ?? null },
    async signUp({ name, email, password }) {
      const { data } = unwrap(await client.auth.signUp({
        email, password, options: { data: { full_name: name }, emailRedirectTo: location.origin },
      }))
      return { confirmEmail: !data.session }
    },
    async signIn(email, password) { unwrap(await client.auth.signInWithPassword({ email, password })) },
    // Each visitor gets a private copy of the demo data (see handle_new_user in the migrations).
    async signInDemo() { unwrap(await client.auth.signInAnonymously()) },
    async signOut() { unwrap(await client.auth.signOut({ scope: 'local' })) },
    async changePassword(email, current, next) {
      const { error } = await client.auth.signInWithPassword({ email, password: current })
      if (error) throw new AppError('Your current password is not correct.', 'CREDENTIALS')
      unwrap(await client.auth.updateUser({ password: next, current_password: current }))
    },
    async sendPasswordReset(email) {
      unwrap(await client.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` }))
    },
    async setNewPassword(next) {
      if (!recovering) throw new AppError('This reset link is no longer active. Request a new one from the log in page.', 'EXPIRED')
      unwrap(await client.auth.updateUser({ password: next }))
      recovering = false
    },
    recovering: () => recovering,
    async rpc<T>(fn: string, args?: Record<string, unknown>) {
      const { data, error } = await client.rpc(fn, args)
      if (error) throw toAppError(error)
      return data as T
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((event) => {
        // Deferred because Supabase holds a lock while this callback runs.
        if (event === 'SIGNED_OUT' || event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') setTimeout(listener, 0)
      })
      return () => data.subscription.unsubscribe()
    },
  }
}

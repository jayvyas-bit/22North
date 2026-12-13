import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Eye, EyeOff, Flame } from 'lucide-react'
import { supabase } from './lib/supabase'

type Mode = 'in' | 'reset'

const input = 'w-full rounded-xl border border-line bg-card px-4 py-3 text-base text-ink'

function PasswordInput({ value, onChange, autoComplete, minLength }: { value: string; onChange: (v: string) => void; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input className={input + ' pr-12'} type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} autoComplete={autoComplete} minLength={minLength} required />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
        className="absolute right-0 top-0 grid size-12 place-items-center text-muted">{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
    </div>
  )
}

function AuthForm() {
  const [mode, setMode] = useState<Mode>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setInfo('')
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message === 'Invalid login credentials' ? 'Email or password is wrong.' : error.message)
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      if (error) setError(error.message); else setInfo('If that email has an account, a reset link is on its way.')
    }
    setBusy(false)
  }

  const title = mode === 'in' ? 'Sign in' : 'Reset password'
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col justify-center gap-6 bg-canvas px-6 py-10 text-ink">
      <div className="flex items-center gap-3">
        <div aria-hidden className="grid size-11 place-items-center rounded-xl bg-brand text-on-brand"><Flame size={22} /></div>
        <h1 className="text-2xl font-semibold">{title}</h1>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-1 block text-sm text-muted">Email</span>
          <input className={input} type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" inputMode="email" required /></label>
        {mode !== 'reset' && (
          <label className="block"><span className="mb-1 block text-sm text-muted">Password</span>
            <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" /></label>
        )}
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-ok-soft px-4 py-3 text-sm text-ok">{info}</p>}
        <button disabled={busy} className="w-full rounded-2xl bg-brand py-4 font-medium text-on-brand disabled:opacity-40">{busy ? 'Please wait' : title}</button>
      </form>
      <div className="flex flex-col items-center gap-1 text-sm text-muted">
        {mode === 'in' && <button className="min-h-11 text-brand" onClick={() => { setMode('reset'); setError(''); setInfo('') }}>Forgot password</button>}
        {mode !== 'in' && <button className="min-h-11 text-brand" onClick={() => { setMode('in'); setError(''); setInfo('') }}>Back to sign in</button>}
        <p className="text-center">Partners only. Ask the founder if you need access.</p>
      </div>
    </main>
  )
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError('')
    const { error } = await supabase!.auth.updateUser({ password: pw })
    setBusy(false); if (error) setError(error.message); else onDone()
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col justify-center gap-6 bg-canvas px-6 py-10 text-ink">
      <div className="flex items-center gap-3"><div aria-hidden className="grid size-11 place-items-center rounded-xl bg-brand text-on-brand"><Flame size={22} /></div><h1 className="text-2xl font-semibold">Choose a new password</h1></div>
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-1 block text-sm text-muted">New password</span>
          <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" minLength={8} />
          <span className="mt-1 block text-sm text-muted">At least 8 characters</span></label>
        {error && <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-bad">{error}</p>}
        <button disabled={busy} className="w-full rounded-2xl bg-brand py-4 font-medium text-on-brand disabled:opacity-40">{busy ? 'Please wait' : 'Save password'}</button>
      </form>
    </main>
  )
}

export type Account = { id: string; email: string; signOut: () => void }
const AccountCtx = createContext<Account | null>(null)
/** The signed-in person, or null when the app runs without a backend. */
export const useAccount = () => useContext(AccountCtx)

/* Shows sign-in until there is a session. With no backend configured it renders the demo as is. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecovering(true); setSession(s) })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) return <>{children}</>
  if (session === undefined) return <div role="status" className="grid min-h-dvh place-items-center bg-canvas text-sm text-muted">Loading</div>
  if (!session) return <AuthForm />
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />
  const account: Account = { id: session.user.id, email: session.user.email ?? '', signOut: () => { supabase!.auth.signOut() } }
  return <AccountCtx.Provider value={account}>{children}</AccountCtx.Provider>
}

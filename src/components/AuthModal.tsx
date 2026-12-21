import { useEffect, useState, type FormEvent } from 'react'
import { loadCloud } from '../services/cloudClient'

type AuthMode = 'signin' | 'signup'

interface AuthModalProps {
  open: boolean
  onClose: () => void
}

function authErrorMessage(error: unknown): string | null {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.'
    case 'auth/email-already-in-use':
      return 'That email is already registered. Try signing in instead.'
    case 'auth/invalid-email':
      return 'That email address doesn’t look right.'
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.'
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Allow popups and try again.'
    case 'auth/operation-not-allowed':
      return 'This sign-in method isn’t enabled for the app yet.'
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}

const INPUT_CLASSES =
  'w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-50 placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none disabled:opacity-60'

export function AuthModal({ open, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setMode('signin')
    setName('')
    setEmail('')
    setPassword('')
    setBusy(false)
    setError(null)
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose, busy])

  if (!open) return null

  function switchMode(next: AuthMode) {
    if (busy) return
    setMode(next)
    setError(null)
  }

  async function handleGoogle() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const cloud = await loadCloud()
      await cloud.signInWithGoogle()
      onClose()
    } catch (err) {
      const message = authErrorMessage(err)
      if (message) setError(message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    if (mode === 'signup' && trimmedName.length < 2) {
      setError('Choose a display name (at least 2 characters).')
      return
    }
    if (!trimmedEmail) {
      setError('Enter your email address.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const cloud = await loadCloud()
      if (mode === 'signup') {
        await cloud.signUpWithEmail(trimmedName, trimmedEmail, password)
      } else {
        await cloud.signInWithEmail(trimmedEmail, password)
      }
      onClose()
    } catch (err) {
      const message = authErrorMessage(err)
      if (message) setError(message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={() => {
        if (!busy) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(event) => event.stopPropagation()}
        className="modal-in max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-2xl border border-zinc-700/80 bg-zinc-900 p-5 shadow-2xl shadow-black/60 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="auth-title" className="text-lg font-bold text-zinc-50">
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close sign in"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-50"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <p className="mb-4 text-xs leading-relaxed text-zinc-400">
          Sign in to submit your daily score and appear on the leaderboards. Your local stats are
          uploaded the first time you sign in.
        </p>

        <div
          role="group"
          aria-label="Account action"
          className="mb-4 flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
        >
          {(
            [
              { value: 'signin', label: 'Sign in' },
              { value: 'signup', label: 'Create account' },
            ] as const
          ).map((option) => {
            const active = option.value === mode
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => switchMode(option.value)}
                disabled={busy}
                className={[
                  'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60',
                  active ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100',
                ].join(' ')}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-100 px-4 py-2.5 text-sm font-bold text-zinc-900 transition-colors hover:bg-white disabled:opacity-60"
        >
          <span className="text-base font-black text-[#4285F4]" aria-hidden="true">
            G
          </span>
          Continue with Google
        </button>

        <div className="my-4 flex items-center gap-3 text-[0.65rem] font-semibold uppercase tracking-wider text-zinc-500">
          <span className="h-px flex-1 bg-zinc-800" />
          or use email
          <span className="h-px flex-1 bg-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {mode === 'signup' ? (
            <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-300">
              Display name
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Shown on leaderboards"
                autoComplete="nickname"
                maxLength={24}
                disabled={busy}
                className={INPUT_CLASSES}
              />
            </label>
          ) : null}

          <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-300">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              disabled={busy}
              className={INPUT_CLASSES}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-semibold text-zinc-300">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              disabled={busy}
              className={INPUT_CLASSES}
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
          >
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}

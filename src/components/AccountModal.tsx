import { useEffect } from 'react'
import type { User } from 'firebase/auth'
import type { UserProfile } from '../services/cloud'
import { displayNameFor } from '../utils/name'

interface AccountModalProps {
  open: boolean
  user: User
  profile: UserProfile | null
  onClose: () => void
  onSignOut: () => void
}

function StatBox({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
      <span className="text-xl font-bold tabular-nums text-zinc-50">{value}</span>
      <span className="mt-0.5 text-center text-[0.6rem] font-medium uppercase tracking-wide text-zinc-400">
        {label}
      </span>
    </div>
  )
}

export function AccountModal({ open, user, profile, onClose, onSignOut }: AccountModalProps) {
  useEffect(() => {
    if (!open) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  const name = profile?.displayName ?? displayNameFor(user)

  return (
    <div
      className="overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-title"
        onClick={(event) => event.stopPropagation()}
        className="modal-in w-full max-w-sm rounded-2xl border border-zinc-700/80 bg-zinc-900 p-5 shadow-2xl shadow-black/60 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="account-title" className="text-lg font-bold text-zinc-50">
            Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account"
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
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

        <div className="mb-5 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
          <p className="truncate text-base font-bold text-zinc-50">{name}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-400">
            {user.email ?? 'Signed in with Google'}
          </p>
        </div>

        <div className="mb-2 grid grid-cols-2 gap-2">
          <StatBox value={profile ? profile.totalSolved : '—'} label="Daily solved" />
          <StatBox value={profile ? profile.totalPoints : '—'} label="Lifetime points" />
        </div>
        <p className="mb-5 text-[0.7rem] leading-relaxed text-zinc-500">
          Lifetime scores count daily puzzles only. They include stats uploaded from this device
          when you first signed in.
        </p>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full rounded-lg border border-zinc-700 px-4 py-2.5 text-sm font-bold text-zinc-200 transition-colors hover:border-red-800 hover:bg-red-950/30 hover:text-red-200"
        >
          Sign out
        </button>
      </div>
    </div>
  )
}

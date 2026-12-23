import { useEffect } from 'react'
import type { User } from 'firebase/auth'
import type { UserProfile } from '../services/cloud'
import type { Today } from '../utils/dailyWord'
import { displayNameFor } from '../utils/name'
import { formatDateKey, formatDuration } from '../utils/time'
import type { GameStatus } from '../types'
import { TodayBoard } from './TodayBoard'

const MAX_GUESSES = 6

interface PostGameModalProps {
  open: boolean
  today: Today
  status: GameStatus
  attempts: number
  target: string
  timeMs: number | null
  user: User | null
  profile: UserProfile | null
  cloudEnabled: boolean
  /** Whether the finished daily has been submitted to the cloud. */
  submitted: boolean
  refreshKey: string | number
  onClose: () => void
  onShare: () => void
  onSignIn: () => void
  onOpenStats: () => void
  onOpenLeaderboard: () => void
}

export function PostGameModal({
  open,
  today,
  status,
  attempts,
  target,
  timeMs,
  user,
  profile,
  cloudEnabled,
  submitted,
  refreshKey,
  onClose,
  onShare,
  onSignIn,
  onOpenStats,
  onOpenLeaderboard,
}: PostGameModalProps) {
  useEffect(() => {
    if (!open) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  const won = status === 'won'
  const displayName =
    profile?.displayName ?? (user ? displayNameFor(user) : 'Player')
  const showBoard = cloudEnabled
  const pendingSubmission = user !== null && won && !submitted

  return (
    <div
      className="overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="postgame-title"
        onClick={(event) => event.stopPropagation()}
        className="modal-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-700/80 bg-zinc-900 p-5 shadow-2xl shadow-black/60 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="postgame-title" className="text-lg font-bold text-zinc-50">
            Daily result
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily result"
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

        <div
          className={[
            'mb-4 rounded-xl border p-4 text-center',
            won
              ? 'border-emerald-600/40 bg-emerald-600/10'
              : 'border-zinc-700/60 bg-zinc-800/40',
          ].join(' ')}
        >
          <p className="text-base font-bold text-zinc-50">{won ? 'Splendid!' : 'So close!'}</p>
          <p className="mt-1 text-sm font-medium text-zinc-300">
            {won
              ? `Solved in ${attempts}/${MAX_GUESSES}${
                  timeMs !== null ? ` · ${formatDuration(timeMs)}` : ''
                }`
              : `The word was ${target}.`}
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Daily puzzle {formatDateKey(today.dateKey)}
          </p>
        </div>

        <button
          type="button"
          onClick={onShare}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99]"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
          </svg>
          Share result
        </button>

        {showBoard ? (
          <>
            <section className="mt-5 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Today’s leaderboard
                </h3>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="shrink-0 text-[0.65rem] font-semibold text-emerald-400 transition-colors hover:text-emerald-300"
                >
                  View all
                </button>
              </div>
              <TodayBoard
                today={today}
                user={user}
                displayName={displayName}
                onSignIn={onSignIn}
                variant="compact"
                refreshKey={refreshKey}
              />
            </section>

            {user === null ? (
              <section className="mt-3 rounded-xl border border-emerald-600/40 bg-emerald-600/10 p-3">
                <p className="text-sm font-semibold text-emerald-50">
                  {won
                    ? `Sign in to put your ${attempts}/${MAX_GUESSES} on today’s board.`
                    : 'Sign in to track your lifetime stats.'}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {won
                    ? 'Your local stats upload automatically when you sign in.'
                    : 'Your daily result is saved on this device.'}
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="mt-2.5 w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-500"
                >
                  Sign in
                </button>
              </section>
            ) : pendingSubmission ? (
              <p className="mt-3 text-center text-xs text-zinc-400">
                Adding you to today’s board…
              </p>
            ) : null}
          </>
        ) : null}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onOpenStats}
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
          >
            View stats
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}

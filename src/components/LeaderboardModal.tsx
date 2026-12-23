import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import type {
  LifetimeBoard,
  LifetimeBoardRow,
  UserProfile,
} from '../services/cloud'
import { loadCloud } from '../services/cloudClient'
import type { Today } from '../utils/dailyWord'
import { BoardRow, SignInPrompt, TodayBoard } from './TodayBoard'

type LeaderboardTab = 'today' | 'lifetime'

interface LeaderboardModalProps {
  open: boolean
  today: Today
  user: User | null
  profile: UserProfile | null
  onClose: () => void
  onSignIn: () => void
  /** Change this to force the today board to refetch. */
  refreshKey?: string | number
}

function errorMessage() {
  return (
    <p className="rounded-lg border border-zinc-800 bg-zinc-800/40 px-3 py-2.5 text-xs text-zinc-400">
      Couldn’t load the leaderboard. Check your connection and try again.
    </p>
  )
}

function loadingMessage() {
  return <p className="py-6 text-center text-xs text-zinc-500">Loading…</p>
}

function lifetimeValue(board: LifetimeBoard, value: number): string {
  return board === 'solved' ? `${value} solved` : `${value} pts`
}

function LifetimeBoardList({
  board,
  user,
  profile,
  displayName,
  onSignIn,
}: {
  board: LifetimeBoard
  user: User | null
  profile: UserProfile | null
  displayName: string
  onSignIn: () => void
}) {
  const [rows, setRows] = useState<LifetimeBoardRow[] | null>(null)
  const [rank, setRank] = useState<number | null>(null)
  const [rankError, setRankError] = useState(false)
  const [error, setError] = useState(false)

  const myValue = profile ? (board === 'solved' ? profile.totalSolved : profile.totalPoints) : 0

  useEffect(() => {
    let cancelled = false
    setRows(null)
    setRank(null)
    setRankError(false)
    setError(false)

    async function load() {
      try {
        const cloud = await loadCloud()
        const [boardResult, rankResult] = await Promise.allSettled([
          cloud.fetchLifetimeBoard(board),
          user && profile ? cloud.fetchMyLifetimeRank(myValue, board) : Promise.resolve(null),
        ])
        if (cancelled) return
        if (boardResult.status === 'fulfilled') setRows(boardResult.value)
        else setError(true)
        if (rankResult.status === 'fulfilled') setRank(rankResult.value)
        else setRankError(true)
      } catch {
        if (!cancelled) setError(true)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [board, user, profile, myValue])

  return (
    <div>
      {error ? (
        errorMessage()
      ) : rows === null ? (
        loadingMessage()
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-zinc-800 bg-zinc-800/40 px-3 py-4 text-center text-xs text-zinc-400">
          No scores yet. Solve a daily puzzle to get on the board.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {rows.map((row, index) => (
            <BoardRow
              key={row.uid}
              rank={index + 1}
              name={row.name}
              value={lifetimeValue(board, row.value)}
              isMe={user !== null && row.uid === user.uid}
            />
          ))}
        </ul>
      )}

      {!error && rows !== null ? (
        <div className="mt-4 border-t border-zinc-800 pt-3">
          {user === null ? (
            <SignInPrompt onSignIn={onSignIn} />
          ) : rankError ? (
            <p className="text-xs text-zinc-500">
              Couldn’t load your position. Reopen the leaderboard to try again.
            </p>
          ) : rank !== null && profile ? (
            <>
              <p className="mb-1.5 text-[0.65rem] font-semibold uppercase tracking-wider text-zinc-500">
                Your position
              </p>
              <ul className="flex flex-col gap-1">
                <BoardRow
                  rank={rank}
                  name={displayName}
                  value={lifetimeValue(board, myValue)}
                  isMe
                />
              </ul>
            </>
          ) : (
            <p className="text-xs text-zinc-500">
              Solve a daily puzzle to join this board.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}

export function LeaderboardModal({
  open,
  today,
  user,
  profile,
  onClose,
  onSignIn,
  refreshKey = 0,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<LeaderboardTab>('today')
  const [lifetimeBoard, setLifetimeBoard] = useState<LifetimeBoard>('solved')

  useEffect(() => {
    if (open) setTab('today')
  }, [open])

  useEffect(() => {
    if (!open) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  const displayName =
    profile?.displayName ??
    (user?.displayName || (user?.email ? user.email.split('@')[0] : 'You'))

  return (
    <div
      className="overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        onClick={(event) => event.stopPropagation()}
        className="modal-in flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-900 shadow-2xl shadow-black/60"
      >
        <div className="border-b border-zinc-800 px-5 pb-4 pt-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 id="leaderboard-title" className="text-lg font-bold text-zinc-50">
              Leaderboard
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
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
            role="tablist"
            aria-label="Leaderboard"
            className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
          >
            {(
              [
                { value: 'today', label: 'Today' },
                { value: 'lifetime', label: 'Lifetime' },
              ] as const
            ).map((option) => {
              const active = tab === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(option.value)}
                  className={[
                    'flex-1 rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors',
                    active ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-zinc-100',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="overflow-y-auto px-4 py-4 sm:px-5">
          {tab === 'today' ? (
            <TodayBoard
              today={today}
              user={user}
              displayName={displayName}
              onSignIn={onSignIn}
              refreshKey={refreshKey}
            />
          ) : (
            <>
              <div
                role="group"
                aria-label="Lifetime board"
                className="mb-3 flex gap-2"
              >
                {(
                  [
                    { value: 'solved', label: 'Most solved' },
                    { value: 'points', label: 'Most points' },
                  ] as const
                ).map((option) => {
                  const active = lifetimeBoard === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLifetimeBoard(option.value)}
                      className={[
                        'flex-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors',
                        active
                          ? 'border-emerald-600/70 bg-emerald-600/15 text-emerald-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200',
                      ].join(' ')}
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
              <p className="mb-3 text-xs text-zinc-500">
                Daily puzzles only · 1 guess = 6 pts down to 6 guesses = 1 pt
              </p>
              <LifetimeBoardList
                board={lifetimeBoard}
                user={user}
                profile={profile}
                displayName={displayName}
                onSignIn={onSignIn}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}

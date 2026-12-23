import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import type { DailyBoardRow, DailyStanding } from '../services/cloud'
import { loadCloud } from '../services/cloudClient'
import type { Today } from '../utils/dailyWord'
import { formatDateKey, formatDuration } from '../utils/time'

const COMPACT_ROWS = 5

export function BoardRow({
  rank,
  name,
  value,
  isMe,
}: {
  rank: number
  name: string
  value: string
  isMe: boolean
}) {
  return (
    <li
      className={[
        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm',
        isMe
          ? 'bg-emerald-600/15 text-emerald-50 ring-1 ring-emerald-500/40'
          : 'text-zinc-200',
      ].join(' ')}
    >
      <span className="w-8 shrink-0 text-right text-xs font-bold tabular-nums text-zinc-500">
        {rank}
      </span>
      <span className="min-w-0 flex-1 truncate font-semibold">
        {name}
        {isMe ? <span className="ml-1 text-xs font-medium text-emerald-400">(you)</span> : null}
      </span>
      <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-400">{value}</span>
    </li>
  )
}

export function SignInPrompt({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-800/40 px-3 py-2.5 text-xs text-zinc-400">
      <span>Sign in to see your position.</span>
      <button
        type="button"
        onClick={onSignIn}
        className="shrink-0 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500"
      >
        Sign in
      </button>
    </div>
  )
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

function dailyValue(attempts: number, timeMs: number): string {
  return `${attempts} ${attempts === 1 ? 'guess' : 'guesses'} · ${formatDuration(timeMs)}`
}

interface TodayBoardProps {
  today: Today
  user: User | null
  displayName: string
  onSignIn: () => void
  /** Compact shows the top few rows plus your own row when you're outside them. */
  variant?: 'full' | 'compact'
  /** Change this to force a refetch (e.g. after sign-in submits the daily result). */
  refreshKey?: string | number
}

export function TodayBoard({
  today,
  user,
  displayName,
  onSignIn,
  variant = 'full',
  refreshKey = 0,
}: TodayBoardProps) {
  const compact = variant === 'compact'
  const [rows, setRows] = useState<DailyBoardRow[] | null>(null)
  const [standing, setStanding] = useState<DailyStanding | null>(null)
  const [standingError, setStandingError] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    setRows(null)
    setStanding(null)
    setStandingError(false)
    setError(false)

    async function load() {
      try {
        const cloud = await loadCloud()
        const [boardResult, standingResult] = await Promise.allSettled([
          cloud.fetchDailyBoard(today.dayIndex),
          user ? cloud.fetchMyDailyStanding(user.uid, today.dayIndex) : Promise.resolve(null),
        ])
        if (cancelled) return
        if (boardResult.status === 'fulfilled') setRows(boardResult.value)
        else setError(true)
        if (standingResult.status === 'fulfilled') setStanding(standingResult.value)
        else setStandingError(true)
      } catch {
        if (!cancelled) setError(true)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [today.dayIndex, user, refreshKey])

  const visibleRows = rows === null ? null : compact ? rows.slice(0, COMPACT_ROWS) : rows
  const myRowVisible =
    user !== null &&
    rows !== null &&
    rows.slice(0, compact ? COMPACT_ROWS : rows.length).some((row) => row.uid === user.uid)
  const showPositionSection = compact ? user !== null && !myRowVisible : true

  return (
    <div>
      {!compact ? (
        <p className="mb-3 text-xs text-zinc-500">
          {formatDateKey(today.dateKey)} daily · fewest guesses first, then fastest time
        </p>
      ) : null}

      {error ? (
        errorMessage()
      ) : visibleRows === null ? (
        loadingMessage()
      ) : visibleRows.length === 0 ? (
        <p className="rounded-lg border border-zinc-800 bg-zinc-800/40 px-3 py-4 text-center text-xs text-zinc-400">
          No one has solved today’s puzzle yet. Be the first!
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {visibleRows.map((row, index) => (
            <BoardRow
              key={row.uid}
              rank={index + 1}
              name={row.name}
              value={dailyValue(row.attempts, row.timeMs)}
              isMe={user !== null && row.uid === user.uid}
            />
          ))}
          {compact && rows !== null && rows.length > COMPACT_ROWS ? (
            <li className="pt-1 text-center text-[0.65rem] font-medium text-zinc-500">
              +{rows.length - COMPACT_ROWS} more
            </li>
          ) : null}
        </ul>
      )}

      {!error && rows !== null && showPositionSection ? (
        <div className={compact ? 'mt-3' : 'mt-4 border-t border-zinc-800 pt-3'}>
          {user === null ? (
            <SignInPrompt onSignIn={onSignIn} />
          ) : standingError ? (
            <p className="text-xs text-zinc-500">
              Couldn’t load your position. Reopen the leaderboard to try again.
            </p>
          ) : standing === null ? null : standing.solved && standing.rank !== null ? (
            <>
              <p className="mb-1.5 text-[0.65rem] font-semibold uppercase tracking-wider text-zinc-500">
                Your position
              </p>
              <ul className="flex flex-col gap-1">
                <BoardRow
                  rank={standing.rank}
                  name={displayName}
                  value={dailyValue(standing.attempts ?? 0, standing.timeMs ?? 0)}
                  isMe
                />
              </ul>
            </>
          ) : standing.played ? (
            <p className="text-xs text-zinc-500">
              You didn’t solve today’s puzzle, so you’re not on today’s board.
            </p>
          ) : (
            <p className="text-xs text-zinc-500">
              You haven’t finished today’s daily yet. Solve it to appear on the board.
            </p>
          )}
        </div>
      ) : null}
    </div>
  )
}

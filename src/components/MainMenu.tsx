import type { Today } from '../utils/dailyWord'
import { wordForDay } from '../utils/dailyWord'
import { MAX_GUESSES, getStatus } from '../utils/game'
import type { DailySave, UnlimitedSave } from '../utils/storage'
import { dailyElapsedMs, formatDateKey, formatDuration } from '../utils/time'

interface MainMenuProps {
  today: Today
  daily: DailySave | null
  unlimited: UnlimitedSave
  now: number
  cloudEnabled: boolean
  onPlayDaily: () => void
  onPlayUnlimited: () => void
  onOpenStats: () => void
  onOpenLeaderboard: () => void
}

function dailySummary(daily: DailySave, today: Today, now: number): string {
  const status = getStatus(daily.guesses, wordForDay(today.dayIndex))
  const elapsed = dailyElapsedMs(daily, now)
  const timePart = elapsed !== null ? ` · ${formatDuration(elapsed)}` : ''

  if (status === 'won') {
    return `Solved in ${daily.guesses.length}/${MAX_GUESSES}${timePart}`
  }
  if (status === 'lost') {
    return `Out of guesses${timePart}`
  }
  return `In progress · ${daily.guesses.length}/${MAX_GUESSES} guesses${timePart}`
}

function unlimitedSummary(unlimited: UnlimitedSave): string {
  const status = getStatus(unlimited.guesses, unlimited.target)

  if (status === 'won') return `Solved in ${unlimited.guesses.length}/${MAX_GUESSES} · Play another`
  if (status === 'lost') return 'Out of guesses · Try another word'
  if (unlimited.guesses.length > 0) {
    return `In progress · ${unlimited.guesses.length}/${MAX_GUESSES} guesses`
  }
  return 'Play a random word'
}

export function MainMenu({
  today,
  daily,
  unlimited,
  now,
  cloudEnabled,
  onPlayDaily,
  onPlayUnlimited,
  onOpenStats,
  onOpenLeaderboard,
}: MainMenuProps) {
  const dailyToday = daily && daily.dayIndex === today.dayIndex ? daily : null

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6 px-4 pb-10 pt-4">
      <div className="text-center">
        <p className="text-3xl font-black tracking-[0.25em] text-zinc-50 sm:text-4xl">MIORDLE</p>
        <p className="mt-2 text-sm text-zinc-400">Guess the five-letter word in six tries.</p>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onPlayDaily}
          className="group rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-left transition-all hover:border-emerald-600/70 hover:bg-zinc-900/70 active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Daily
            </span>
            <span className="text-xs text-zinc-500">{formatDateKey(today.dateKey)}</span>
          </div>
          <p className="mt-2 text-lg font-bold text-zinc-50">Today’s puzzle</p>
          <p className="mt-1 text-sm tabular-nums text-zinc-400">
            {dailyToday ? dailySummary(dailyToday, today, now) : 'Play today’s word'}
          </p>
        </button>

        <button
          type="button"
          onClick={onPlayUnlimited}
          className="group rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-left transition-all hover:border-amber-500/60 hover:bg-zinc-900/70 active:scale-[0.99]"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Unlimited
            </span>
            <span className="text-xs text-zinc-500">No timer</span>
          </div>
          <p className="mt-2 text-lg font-bold text-zinc-50">Practice mode</p>
          <p className="mt-1 text-sm tabular-nums text-zinc-400">{unlimitedSummary(unlimited)}</p>
        </button>
      </div>

      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={onOpenStats}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
            <path d="M4 13.5h4V20H4v-6.5Zm6-9.5h4v16h-4V4Zm6 5.5h4V20h-4v-7.5Z" />
          </svg>
          Statistics
        </button>
        {cloudEnabled ? (
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M8 4h8v4a4 4 0 0 1-8 0V4Z" />
              <path d="M8 5H5v1a3 3 0 0 0 3 3M16 5h3v1a3 3 0 0 1-3 3" />
              <path d="M12 12v3m-3 4h6m-6 0v-2h6v2" />
            </svg>
            Leaderboard
          </button>
        ) : null}
      </div>

      <p className="text-center text-[0.7rem] text-zinc-600">
        New daily puzzle at midnight Malaysia time.
      </p>
    </main>
  )
}

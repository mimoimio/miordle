import { useEffect, useState } from 'react'
import type { GameStatus, Mode, Stats, StatsByMode } from '../types'

const MAX_GUESSES = 6

const MODE_TABS: { value: Mode; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'unlimited', label: 'Unlimited' },
]

interface StatsModalProps {
  open: boolean
  statsByMode: StatsByMode
  mode: Mode
  status: GameStatus
  attempts: number
  target: string
  dateKey: string
  /** True when the modal belongs to a finished round in the current view. */
  showResult: boolean
  onClose: () => void
  onShare: () => void
}

function StatBox({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-2xl font-bold text-zinc-50 sm:text-3xl">{value}</span>
      <span className="mt-0.5 text-center text-[0.6rem] font-medium uppercase tracking-wide text-zinc-400 sm:text-[0.65rem]">
        {label}
      </span>
    </div>
  )
}

function StatsContent({ stats, highlight }: { stats: Stats; highlight: number | null }) {
  const maxCount = Math.max(1, ...stats.guessDistribution)

  return (
    <>
      <div className="mb-6 grid grid-cols-4 gap-2">
        <StatBox value={stats.played} label="Played" />
        <StatBox value={`${stats.winPercentage}%`} label="Win %" />
        <StatBox value={stats.currentStreak} label="Current streak" />
        <StatBox value={stats.maxStreak} label="Max streak" />
      </div>

      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        Guess distribution
      </h3>

      <div className="mb-6 flex flex-col gap-1.5">
        {stats.guessDistribution.map((count, index) => {
          const isHighlighted = highlight === index + 1
          const width = Math.max(6, Math.round((count / maxCount) * 100))

          return (
            <div key={index} className="flex items-center gap-2 text-xs">
              <span className="w-3 font-semibold text-zinc-400">{index + 1}</span>
              <div className="flex-1">
                <div
                  className={[
                    'flex h-5 items-center justify-end rounded-sm px-1.5 font-semibold transition-colors',
                    isHighlighted
                      ? 'bg-emerald-600 text-white'
                      : count === 0
                        ? 'bg-zinc-800 text-zinc-500'
                        : 'bg-zinc-700 text-zinc-100',
                  ].join(' ')}
                  style={{ width: `${width}%` }}
                >
                  {count}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

export function StatsModal({
  open,
  statsByMode,
  mode,
  status,
  attempts,
  target,
  dateKey,
  showResult,
  onClose,
  onShare,
}: StatsModalProps) {
  const [tab, setTab] = useState<Mode>(mode)

  useEffect(() => {
    if (open) setTab(mode)
  }, [open, mode])

  useEffect(() => {
    if (!open) return

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open, onClose])

  if (!open) return null

  const finished = showResult && status !== 'playing'
  const resultVisible = finished && tab === mode
  const stats = statsByMode[tab]

  return (
    <div
      className="overlay-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-title"
        onClick={(event) => event.stopPropagation()}
        className="modal-in max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-700/80 bg-zinc-900 p-5 shadow-2xl shadow-black/60 sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="stats-title" className="text-lg font-bold text-zinc-50">
            Statistics
          </h2>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Statistics mode"
              className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
            >
              {MODE_TABS.map((option) => {
                const active = option.value === tab
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTab(option.value)}
                    className={[
                      'rounded-md px-2 py-1 text-[0.65rem] font-semibold uppercase tracking-wide transition-colors',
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
              onClick={onClose}
              aria-label="Close statistics"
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
        </div>

        {resultVisible ? (
          <div className="mb-5 rounded-xl border border-zinc-700/60 bg-zinc-800/40 p-3 text-center">
            <p className="text-sm font-semibold text-zinc-50">
              {status === 'won'
                ? `Splendid! Solved in ${attempts}/${MAX_GUESSES}.`
                : `The word was ${target}.`}
            </p>
            <p className="mt-0.5 text-xs text-zinc-400">
              {mode === 'daily' ? `Daily puzzle ${dateKey}` : 'Unlimited mode'}
            </p>
          </div>
        ) : null}

        <StatsContent
          stats={stats}
          highlight={resultVisible && status === 'won' ? attempts : null}
        />

        {resultVisible ? (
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
            Share
          </button>
        ) : (
          <p className="text-center text-xs text-zinc-500">
            {showResult && status === 'playing'
              ? 'Keep guessing — your stats update when the round ends.'
              : tab === 'daily'
                ? 'Daily stats are saved on this device.'
                : 'Unlimited stats are saved on this device.'}
          </p>
        )}
      </div>
    </div>
  )
}

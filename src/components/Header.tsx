import type { Mode } from '../types'

export type View = 'menu' | Mode

interface HeaderProps {
  view: View
  cloudEnabled: boolean
  timerLabel: string | null
  accountLabel: string | null
  onBack: () => void
  onOpenStats: () => void
  onOpenLeaderboard: () => void
  onAccount: () => void
}

export function Header({
  view,
  cloudEnabled,
  timerLabel,
  accountLabel,
  onBack,
  onOpenStats,
  onOpenLeaderboard,
  onAccount,
}: HeaderProps) {
  return (
    <header className="border-b border-zinc-800/80">
      <div className="mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-1.5">
          {view !== 'menu' ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to menu"
              className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
          ) : null}

          {view === 'menu' ? (
            <h1 className="text-lg font-black tracking-[0.2em] text-zinc-50 sm:text-xl">MIORDLE</h1>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm font-black uppercase tracking-[0.18em] text-zinc-100">
                {view}
              </span>
              {timerLabel ? (
                <span
                  className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-400"
                  aria-label="Elapsed time"
                >
                  {timerLabel}
                </span>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {view !== 'menu' ? (
            <>
              <button
                type="button"
                onClick={onOpenStats}
                aria-label="Statistics"
                className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                  <path d="M4 13.5h4V20H4v-6.5Zm6-9.5h4v16h-4V4Zm6 5.5h4V20h-4v-7.5Z" />
                </svg>
              </button>
              {cloudEnabled ? (
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  aria-label="Leaderboard"
                  className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-5"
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
                </button>
              ) : null}
            </>
          ) : null}

          {cloudEnabled ? (
            <button
              type="button"
              onClick={onAccount}
              className="max-w-28 truncate rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:text-white"
            >
              {accountLabel ?? 'Sign in'}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  )
}

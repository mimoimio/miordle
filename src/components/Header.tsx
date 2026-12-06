import type { Mode } from '../types'

interface HeaderProps {
  mode: Mode
  onModeChange: (mode: Mode) => void
  onOpenStats: () => void
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'unlimited', label: 'Unlimited' },
]

export function Header({ mode, onModeChange, onOpenStats }: HeaderProps) {
  return (
    <header className="border-b border-zinc-800/80">
      <div className="mx-auto flex h-14 w-full max-w-lg items-center justify-between gap-2 px-3">
        <h1 className="text-lg font-black tracking-[0.2em] text-zinc-50 sm:text-xl">MIORDLE</h1>

        <div className="flex items-center gap-1.5">
          <div
            role="group"
            aria-label="Game mode"
            className="flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5"
          >
            {MODES.map((option) => {
              const active = option.value === mode

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onModeChange(option.value)}
                  className={[
                    'rounded-md px-2 py-1 text-[0.65rem] font-semibold uppercase tracking-wide transition-colors sm:px-2.5 sm:text-xs',
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-100',
                  ].join(' ')}
                >
                  {option.label}
                </button>
              )
            })}
          </div>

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
        </div>
      </div>
    </header>
  )
}

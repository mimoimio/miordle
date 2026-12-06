import type { LetterState } from '../types'

const KEY_ROWS: string[][] = [
  'QWERTYUIOP'.split(''),
  'ASDFGHJKL'.split(''),
  ['ENTER', ...'ZXCVBNM'.split(''), 'BACKSPACE'],
]

const KEY_STATUS: Record<LetterState, string> = {
  correct: 'bg-emerald-600 text-white hover:bg-emerald-500',
  present: 'bg-amber-500 text-zinc-950 hover:bg-amber-400',
  absent: 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700',
  empty: 'bg-zinc-700 text-zinc-100 hover:bg-zinc-600',
}

interface KeyboardProps {
  statuses: Record<string, LetterState>
  onKey: (key: string) => void
}

export function Keyboard({ statuses, onKey }: KeyboardProps) {
  return (
    <div className="flex w-full flex-col gap-1.5" aria-label="On-screen keyboard">
      {KEY_ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="flex w-full justify-center gap-1 sm:gap-1.5">
          {row.map((key) => {
            const isAction = key === 'ENTER' || key === 'BACKSPACE'
            const status = statuses[key] ?? 'empty'

            return (
              <button
                key={key}
                type="button"
                onClick={() => onKey(key)}
                onMouseDown={(event) => event.preventDefault()}
                aria-label={key === 'BACKSPACE' ? 'Backspace' : key}
                className={[
                  'flex h-11 select-none items-center justify-center rounded-md font-bold uppercase transition-colors duration-100 active:scale-95 sm:h-14',
                  isAction
                    ? 'flex-[1.6] px-1 text-[0.6rem] tracking-wide sm:text-xs'
                    : 'flex-1 text-sm sm:text-base',
                  KEY_STATUS[status],
                ].join(' ')}
              >
                {key === 'BACKSPACE' ? '⌫' : key}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

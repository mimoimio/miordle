import type { CSSProperties } from 'react'
import type { LetterState } from '../types'

interface TileProps {
  letter: string
  state: LetterState
  revealing: boolean
  revealDelay: number
}

const REVEAL_COLORS: Record<Exclude<LetterState, 'empty'>, { bg: string; text: string }> = {
  correct: { bg: '#059669', text: '#ffffff' },
  present: { bg: '#f59e0b', text: '#09090b' },
  absent: { bg: '#27272a', text: '#d4d4d8' },
}

const STATIC_CLASSES: Record<LetterState, string> = {
  correct: 'border-emerald-600 bg-emerald-600 text-white',
  present: 'border-amber-500 bg-amber-500 text-zinc-950',
  absent: 'border-zinc-800 bg-zinc-800 text-zinc-400',
  empty: 'border-zinc-800 bg-transparent text-zinc-50',
}

export function Tile({ letter, state, revealing, revealDelay }: TileProps) {
  const isDraft = state === 'empty'
  const revealColor = REVEAL_COLORS[state === 'empty' ? 'absent' : state]

  const revealStyle = revealing
    ? ({
        '--reveal-bg': revealColor.bg,
        '--reveal-text': revealColor.text,
        '--reveal-delay': `${revealDelay}ms`,
      } as CSSProperties)
    : undefined

  const classes = [
    'flex aspect-square w-full select-none items-center justify-center rounded-[4px] border-2 text-[1.7rem] font-extrabold uppercase leading-none sm:text-3xl',
    revealing ? 'tile-reveal border-zinc-700 bg-transparent text-zinc-50' : STATIC_CLASSES[state],
    !revealing && isDraft && letter ? 'border-zinc-600' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} style={revealStyle} aria-hidden="true">
      {letter ? (
        <span key={letter} className={!revealing && isDraft ? 'tile-pop' : undefined}>
          {letter}
        </span>
      ) : null}
    </div>
  )
}

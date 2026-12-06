import { evaluateGuess } from '../utils/evaluateGuess'
import { Tile } from './Tile'

const WORD_LENGTH = 5
const ROWS = 6

interface BoardProps {
  guesses: string[]
  draft: string
  target: string
  revealingRow: number | null
  shakeRow: number | null
}

function EmptyRow({ rowIndex }: { rowIndex: number }) {
  return (
    <div key={`empty-${rowIndex}`} className="grid grid-cols-5 gap-1.5 sm:gap-2">
      {Array.from({ length: WORD_LENGTH }, (_, column) => (
        <Tile key={column} letter="" state="empty" revealing={false} revealDelay={0} />
      ))}
    </div>
  )
}

export function Board({ guesses, draft, target, revealingRow, shakeRow }: BoardProps) {
  return (
    <div className="board grid grid-rows-6 gap-1.5 sm:gap-2" aria-label="Guess board">
      {Array.from({ length: ROWS }, (_, rowIndex) => {
        if (rowIndex < guesses.length) {
          const guess = guesses[rowIndex]
          const states = evaluateGuess(guess, target)
          const revealing = rowIndex === revealingRow

          return (
            <div key={`guess-${rowIndex}`} className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {Array.from({ length: WORD_LENGTH }, (_, column) => (
                <Tile
                  key={column}
                  letter={guess[column] ?? ''}
                  state={states[column]}
                  revealing={revealing}
                  revealDelay={column * 150}
                />
              ))}
            </div>
          )
        }

        if (rowIndex === guesses.length) {
          const shaking = rowIndex === shakeRow

          return (
            <div
              key={`draft-${rowIndex}`}
              className={`grid grid-cols-5 gap-1.5 sm:gap-2 ${shaking ? 'animate-shake' : ''}`}
            >
              {Array.from({ length: WORD_LENGTH }, (_, column) => (
                <Tile
                  key={column}
                  letter={draft[column] ?? ''}
                  state="empty"
                  revealing={false}
                  revealDelay={0}
                />
              ))}
            </div>
          )
        }

        return <EmptyRow key={`empty-${rowIndex}`} rowIndex={rowIndex} />
      })}
    </div>
  )
}

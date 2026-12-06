import type { LetterState } from '../types'

const PRIORITY: Record<LetterState, number> = {
  empty: 0,
  absent: 1,
  present: 2,
  correct: 3,
}

/**
 * Two-pass Wordle evaluation.
 *
 * Pass 1 marks exact positional matches and "uses up" those letters so that
 * duplicates are never over-highlighted. Pass 2 only marks a letter as
 * "present" while the target still has an unused copy of it.
 */
export function evaluateGuess(guess: string, target: string): LetterState[] {
  const result: LetterState[] = Array.from({ length: guess.length }, () => 'absent')
  const targetCounts = new Map<string, number>()

  for (const letter of target) {
    targetCounts.set(letter, (targetCounts.get(letter) ?? 0) + 1)
  }

  // Pass 1: exact matches.
  for (let i = 0; i < guess.length; i += 1) {
    if (guess[i] === target[i]) {
      result[i] = 'correct'
      targetCounts.set(guess[i], (targetCounts.get(guess[i]) ?? 1) - 1)
    }
  }

  // Pass 2: present letters, consuming remaining target letters.
  for (let i = 0; i < guess.length; i += 1) {
    if (result[i] === 'correct') continue

    const letter = guess[i]
    const remaining = targetCounts.get(letter) ?? 0

    if (remaining > 0) {
      result[i] = 'present'
      targetCounts.set(letter, remaining - 1)
    } else {
      result[i] = 'absent'
    }
  }

  return result
}

/**
 * Collapse every submitted guess into a per-letter keyboard status using the
 * priority correct > present > absent > empty.
 */
export function getKeyboardStatuses(
  guesses: string[],
  target: string,
): Record<string, LetterState> {
  const statuses: Record<string, LetterState> = {}

  for (const guess of guesses) {
    const states = evaluateGuess(guess, target)

    for (let i = 0; i < guess.length; i += 1) {
      const letter = guess[i]
      const next = states[i]
      const previous = statuses[letter]

      if (previous === undefined || PRIORITY[next] > PRIORITY[previous]) {
        statuses[letter] = next
      }
    }
  }

  return statuses
}

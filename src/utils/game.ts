import type { GameStatus } from '../types'

export const WORD_LENGTH = 5
export const MAX_GUESSES = 6

export function getStatus(guesses: string[], target: string): GameStatus {
  if (guesses.includes(target)) return 'won'
  if (guesses.length >= MAX_GUESSES) return 'lost'
  return 'playing'
}

/** Points for solving a daily: 1 guess = 6 pts ... 6 guesses = 1 pt. */
export function pointsForAttempts(attempts: number): number {
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > MAX_GUESSES) return 0
  return MAX_GUESSES + 1 - attempts
}

/** Reconstruct lifetime points from a guess distribution (index 0 = solved in 1). */
export function pointsFromDistribution(distribution: number[]): number {
  return distribution.reduce((sum, count, index) => {
    const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
    return sum + n * pointsForAttempts(index + 1)
  }, 0)
}

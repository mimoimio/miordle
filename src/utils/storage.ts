import type { Mode, Stats } from '../types'

const STATS_KEY = 'miordle:stats:v1'
const DAILY_KEY = 'miordle:daily:v1'

export interface DailySave {
  dayIndex: number
  guesses: string[]
  recorded: boolean
}

export function createEmptyStats(): Stats {
  return {
    played: 0,
    wins: 0,
    winPercentage: 0,
    currentStreak: 0,
    maxStreak: 0,
    guessDistribution: [0, 0, 0, 0, 0, 0],
    lastDailyIndex: null,
  }
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

export function loadStats(): Stats {
  const fallback = createEmptyStats()

  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (!raw) return fallback

    const parsed = JSON.parse(raw) as Partial<Stats>
    const played = toNumber(parsed.played)
    const wins = Math.min(played, toNumber(parsed.wins))

    const distribution = Array.isArray(parsed.guessDistribution)
      ? parsed.guessDistribution.slice(0, 6).map((count) => toNumber(count))
      : []
    while (distribution.length < 6) distribution.push(0)

    return {
      played,
      wins,
      winPercentage: played > 0 ? Math.round((wins / played) * 100) : 0,
      currentStreak: toNumber(parsed.currentStreak),
      maxStreak: toNumber(parsed.maxStreak),
      guessDistribution: distribution,
      lastDailyIndex:
        typeof parsed.lastDailyIndex === 'number' ? parsed.lastDailyIndex : null,
    }
  } catch {
    return fallback
  }
}

export function saveStats(stats: Stats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    // Storage can be unavailable (private mode / quota); stats are non-critical.
  }
}

export function loadDaily(dayIndex: number): DailySave | null {
  try {
    const raw = localStorage.getItem(DAILY_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<DailySave>
    if (parsed.dayIndex !== dayIndex || !Array.isArray(parsed.guesses)) return null

    const guesses = parsed.guesses
      .filter((guess): guess is string => typeof guess === 'string' && /^[A-Z]{5}$/.test(guess))
      .slice(0, 6)

    return { dayIndex, guesses, recorded: parsed.recorded === true }
  } catch {
    return null
  }
}

export function saveDaily(save: DailySave): void {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(save))
  } catch {
    // Non-critical.
  }
}

export interface GameResult {
  won: boolean
  attempts: number
  mode: Mode
  dayIndex: number
}

/**
 * Update aggregate stats. Streaks only advance for the Daily mode; Unlimited
 * games still count toward played/wins/distribution.
 */
export function recordGame(previous: Stats, result: GameResult): Stats {
  const next: Stats = {
    ...previous,
    guessDistribution: [...previous.guessDistribution],
  }

  next.played += 1

  if (result.won) {
    next.wins += 1
    const bucket = Math.min(Math.max(result.attempts - 1, 0), 5)
    next.guessDistribution[bucket] += 1
  }

  if (result.mode === 'daily') {
    if (result.won) {
      next.currentStreak =
        previous.lastDailyIndex !== null && result.dayIndex === previous.lastDailyIndex + 1
          ? previous.currentStreak + 1
          : 1
    } else {
      next.currentStreak = 0
    }
    next.maxStreak = Math.max(previous.maxStreak, next.currentStreak)
    next.lastDailyIndex = result.dayIndex
  }

  next.winPercentage = next.played > 0 ? Math.round((next.wins / next.played) * 100) : 0
  return next
}

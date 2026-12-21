import type { Mode, Stats, StatsByMode } from '../types'
import { MAX_GUESSES } from './game'

const STATS_KEY = 'miordle:stats:v2'
const DAILY_KEY = 'miordle:daily:v2'
const UNLIMITED_KEY = 'miordle:unlimited:v2'

// v1 kept one mixed stats object and a single day's daily save.
const LEGACY_STATS_KEY = 'miordle:stats:v1'
const LEGACY_DAILY_KEY = 'miordle:daily:v1'

const WORD_PATTERN = /^[A-Z]{5}$/

export interface DailySave {
  dayIndex: number
  guesses: string[]
  recorded: boolean
  /** Epoch ms when the daily was first opened. Set once, never reset. */
  startedAt: number | null
  /** Epoch ms when the round ended (win or loss); freezes the timer. */
  finishedAt: number | null
  /** True once the finished result has been stored on the leaderboard server. */
  submitted: boolean
}

export interface UnlimitedSave {
  target: string
  guesses: string[]
}

export interface GameResult {
  won: boolean
  attempts: number
  mode: Mode
  dayIndex: number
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

export function createEmptyStatsByMode(): StatsByMode {
  return { daily: createEmptyStats(), unlimited: createEmptyStats() }
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

function parseStats(value: unknown): Stats {
  if (typeof value !== 'object' || value === null) return createEmptyStats()

  const parsed = value as Partial<Stats>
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
      typeof parsed.lastDailyIndex === 'number' && Number.isFinite(parsed.lastDailyIndex)
        ? parsed.lastDailyIndex
        : null,
  }
}

export function loadStats(): StatsByMode {
  try {
    const raw = localStorage.getItem(STATS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StatsByMode>
      return {
        daily: parseStats(parsed.daily),
        unlimited: parseStats(parsed.unlimited),
      }
    }

    const legacy = localStorage.getItem(LEGACY_STATS_KEY)
    if (legacy) {
      // v1 mixed daily and unlimited into one object; keep it under daily since
      // streaks were already daily-only. Unlimited starts fresh.
      const migrated: StatsByMode = {
        daily: parseStats(JSON.parse(legacy)),
        unlimited: createEmptyStats(),
      }
      saveStats(migrated)
      localStorage.removeItem(LEGACY_STATS_KEY)
      return migrated
    }
  } catch {
    // Corrupt or unavailable storage: fall back to empty stats.
  }

  return createEmptyStatsByMode()
}

export function saveStats(stats: StatsByMode): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats))
  } catch {
    // Storage can be unavailable (private mode / quota); stats are non-critical.
  }
}

function sanitizeGuesses(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((guess): guess is string => typeof guess === 'string' && WORD_PATTERN.test(guess)).slice(0, MAX_GUESSES)
}

function parseTimestamp(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

export function loadDaily(dayIndex: number): DailySave | null {
  try {
    const raw = localStorage.getItem(DAILY_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailySave>
      if (parsed.dayIndex !== dayIndex) return null

      return {
        dayIndex,
        guesses: sanitizeGuesses(parsed.guesses),
        recorded: parsed.recorded === true,
        startedAt: parseTimestamp(parsed.startedAt),
        finishedAt: parseTimestamp(parsed.finishedAt),
        submitted: parsed.submitted === true,
      }
    }

    const legacy = localStorage.getItem(LEGACY_DAILY_KEY)
    if (legacy) {
      localStorage.removeItem(LEGACY_DAILY_KEY)
      const parsed = JSON.parse(legacy) as Partial<DailySave>
      if (parsed.dayIndex !== dayIndex) return null

      // v1 had no timer; the clock starts the next time today's daily is opened.
      return {
        dayIndex,
        guesses: sanitizeGuesses(parsed.guesses),
        recorded: parsed.recorded === true,
        startedAt: null,
        finishedAt: null,
        submitted: false,
      }
    }
  } catch {
    // Corrupt or unavailable storage: treat as no save for today.
  }

  return null
}

export function saveDaily(save: DailySave): void {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(save))
  } catch {
    // Non-critical.
  }
}

export function loadUnlimited(): UnlimitedSave | null {
  try {
    const raw = localStorage.getItem(UNLIMITED_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<UnlimitedSave>
    if (typeof parsed.target !== 'string' || !WORD_PATTERN.test(parsed.target)) return null

    return { target: parsed.target, guesses: sanitizeGuesses(parsed.guesses) }
  } catch {
    return null
  }
}

export function saveUnlimited(save: UnlimitedSave): void {
  try {
    localStorage.setItem(UNLIMITED_KEY, JSON.stringify(save))
  } catch {
    // Non-critical.
  }
}

/**
 * Update stats for one mode. Streaks only advance for Daily; Unlimited games
 * still count toward played/wins/distribution for that mode.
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

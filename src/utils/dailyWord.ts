import { ANSWERS } from '../data/words'

const MS_PER_DAY = 86_400_000
// The daily puzzle flips at midnight Malaysia time (UTC+8, no daylight saving).
const MALAYSIA_OFFSET_MS = 8 * 60 * 60 * 1000
// Anchored to 2026-01-01 in Malaysia time. Everything is derived from calendar
// days in that fixed zone, so everyone gets the same puzzle at the same moment.
const EPOCH = Date.UTC(2026, 0, 1)

export interface Today {
  dayIndex: number
  dateKey: string
}

export function getToday(date: Date = new Date()): Today {
  // Shift into Malaysia wall-clock time, then read the UTC calendar fields.
  const shifted = new Date(date.getTime() + MALAYSIA_OFFSET_MS)
  const year = shifted.getUTCFullYear()
  const month = shifted.getUTCMonth()
  const day = shifted.getUTCDate()
  const midnightUtc = Date.UTC(year, month, day)

  return {
    dayIndex: Math.floor((midnightUtc - EPOCH) / MS_PER_DAY),
    dateKey: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  }
}

// From this day (2026-12-31 Malaysia time) the daily order switches from the
// alphabetical list to a fixed-seed shuffle, so future words are deterministic
// but not sequential down the alphabet.
const SHUFFLE_START_DAY = 364
const SHUFFLE_SEED = 0x9e3779b9

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleAnswers(): string[] {
  const next = mulberry32(SHUFFLE_SEED)
  const order = [...ANSWERS]
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1))
    const current = order[i]
    order[i] = order[j]
    order[j] = current
  }
  return order
}

const SHUFFLED_ANSWERS = shuffleAnswers()

export function wordForDay(dayIndex: number): string {
  if (dayIndex < SHUFFLE_START_DAY) {
    const index = ((dayIndex % ANSWERS.length) + ANSWERS.length) % ANSWERS.length
    return ANSWERS[index]
  }
  const index = (dayIndex - SHUFFLE_START_DAY) % SHUFFLED_ANSWERS.length
  return SHUFFLED_ANSWERS[index]
}

export function getDailyWord(date: Date = new Date()): string {
  return wordForDay(getToday(date).dayIndex)
}

export function getRandomWord(exclude?: string): string {
  let index = Math.floor(Math.random() * ANSWERS.length)

  if (exclude !== undefined) {
    let guard = 0
    while (ANSWERS[index] === exclude && guard < 20) {
      index = Math.floor(Math.random() * ANSWERS.length)
      guard += 1
    }
  }

  return ANSWERS[index]
}

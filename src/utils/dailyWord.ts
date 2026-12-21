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

export function wordForDay(dayIndex: number): string {
  const index = ((dayIndex % ANSWERS.length) + ANSWERS.length) % ANSWERS.length
  return ANSWERS[index]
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

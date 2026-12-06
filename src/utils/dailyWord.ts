import { ANSWERS } from '../data/words'

const MS_PER_DAY = 86_400_000
// Anchored to 2026-01-01T00:00:00. Everything is derived from calendar days,
// so everyone on the same date sees the same answer.
const EPOCH = Date.UTC(2026, 0, 1)

export interface Today {
  dayIndex: number
  dateKey: string
}

function localDayIndex(date: Date): number {
  const midnightUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.floor((midnightUtc - EPOCH) / MS_PER_DAY)
}

export function getToday(date: Date = new Date()): Today {
  return {
    dayIndex: localDayIndex(date),
    dateKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`,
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

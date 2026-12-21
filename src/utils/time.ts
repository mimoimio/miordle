import type { DailySave } from './storage'

/** Format a duration as m:ss, or h:mm:ss once it passes an hour. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * Elapsed time for a daily. The clock starts the first time the daily is opened
 * and never resets; once finished it stays frozen at the stored finish time.
 */
export function dailyElapsedMs(
  save: Pick<DailySave, 'startedAt' | 'finishedAt'>,
  now: number,
): number | null {
  if (save.startedAt === null) return null
  const end = save.finishedAt ?? now
  return Math.max(0, end - save.startedAt)
}

/** Turn a Malaysia-time YYYY-MM-DD key into a short readable date. */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  if (!year || !month || !day) return dateKey
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

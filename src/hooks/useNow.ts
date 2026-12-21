import { useEffect, useState } from 'react'

/**
 * Returns the current epoch time, refreshed every `intervalMs` while `active`.
 * When inactive it stops ticking and returns once the effect re-activates.
 */
export function useNow(intervalMs: number, active: boolean): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!active) return

    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [active, intervalMs])

  return now
}

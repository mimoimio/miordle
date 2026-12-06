import { useEffect, useRef, useState } from 'react'
import { Board } from './components/Board'
import { Header } from './components/Header'
import { Keyboard } from './components/Keyboard'
import { StatsModal } from './components/StatsModal'
import { Toast } from './components/Toast'
import { VALID_WORDS } from './data/words'
import { getRandomWord, getToday, wordForDay } from './utils/dailyWord'
import { evaluateGuess, getKeyboardStatuses } from './utils/evaluateGuess'
import { loadDaily, loadStats, recordGame, saveDaily, saveStats } from './utils/storage'
import type { GameStatus, Mode, Stats, ToastMessage } from './types'

const WORD_LENGTH = 5
const MAX_GUESSES = 6
const REVEAL_STAGGER = 150
const FLIP_DURATION = 560
const REVEAL_TOTAL = (WORD_LENGTH - 1) * REVEAL_STAGGER + FLIP_DURATION

interface Session {
  target: string
  guesses: string[]
}

interface DailySession extends Session {
  recorded: boolean
}

function getStatus(guesses: string[], target: string): GameStatus {
  if (guesses.includes(target)) return 'won'
  if (guesses.length >= MAX_GUESSES) return 'lost'
  return 'playing'
}

export default function App() {
  const [today] = useState(getToday)
  const [stats, setStats] = useState<Stats>(loadStats)
  const [mode, setMode] = useState<Mode>('daily')
  const [daily, setDaily] = useState<DailySession>(() => {
    const saved = loadDaily(today.dayIndex)
    return {
      target: wordForDay(today.dayIndex),
      guesses: saved?.guesses ?? [],
      recorded: saved?.recorded ?? false,
    }
  })
  const [unlimited, setUnlimited] = useState<Session>(() => ({
    target: getRandomWord(),
    guesses: [],
  }))
  const [drafts, setDrafts] = useState<Record<Mode, string>>({ daily: '', unlimited: '' })
  const [revealingRow, setRevealingRow] = useState<number | null>(null)
  const [shake, setShake] = useState<{ row: number; nonce: number } | null>(null)
  const [message, setMessage] = useState<ToastMessage | null>(null)
  const [statsOpen, setStatsOpen] = useState(false)

  const revealTimer = useRef<number | null>(null)
  const shakeTimer = useRef<number | null>(null)
  const endTimer = useRef<number | null>(null)

  const session = mode === 'daily' ? daily : unlimited
  const draft = drafts[mode]
  const status = getStatus(session.guesses, session.target)
  const isRevealing = revealingRow !== null
  const attempts = session.guesses.length
  const keyboardStatuses = getKeyboardStatuses(session.guesses, session.target)

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(null), 2200)
    return () => window.clearTimeout(timer)
  }, [message])

  useEffect(() => {
    return () => {
      if (revealTimer.current) window.clearTimeout(revealTimer.current)
      if (shakeTimer.current) window.clearTimeout(shakeTimer.current)
      if (endTimer.current) window.clearTimeout(endTimer.current)
    }
  }, [])

  function showToast(text: string) {
    setMessage({ id: Date.now() + Math.random(), text })
  }

  function cancelPendingAnimations() {
    if (revealTimer.current) {
      window.clearTimeout(revealTimer.current)
      revealTimer.current = null
    }
    if (shakeTimer.current) {
      window.clearTimeout(shakeTimer.current)
      shakeTimer.current = null
    }
    if (endTimer.current) {
      window.clearTimeout(endTimer.current)
      endTimer.current = null
    }
    setRevealingRow(null)
    setShake(null)
  }

  function triggerShake() {
    setShake({ row: attempts, nonce: Date.now() })
    if (shakeTimer.current) window.clearTimeout(shakeTimer.current)
    shakeTimer.current = window.setTimeout(() => {
      setShake(null)
      shakeTimer.current = null
    }, 500)
  }

  function recordFinishedGame(won: boolean, guessCount: number): Stats {
    const nextStats = recordGame(stats, {
      won,
      attempts: guessCount,
      mode,
      dayIndex: today.dayIndex,
    })
    setStats(nextStats)
    saveStats(nextStats)
    return nextStats
  }

  function submitGuess() {
    if (status !== 'playing' || isRevealing) return

    const guess = draft

    if (guess.length < WORD_LENGTH) {
      showToast('Not enough letters')
      triggerShake()
      return
    }

    if (!VALID_WORDS.has(guess)) {
      showToast('Not in word list')
      triggerShake()
      return
    }

    const guesses = [...session.guesses, guess]
    const won = guess === session.target
    const lost = !won && guesses.length >= MAX_GUESSES
    const nextStatus: GameStatus = won ? 'won' : lost ? 'lost' : 'playing'
    const rowIndex = session.guesses.length

    setDrafts((current) => ({ ...current, [mode]: '' }))
    setRevealingRow(rowIndex)

    if (mode === 'daily') {
      let recorded = daily.recorded

      if (nextStatus !== 'playing' && !recorded) {
        recordFinishedGame(won, guesses.length)
        recorded = true
      }

      setDaily({ ...daily, guesses, recorded })
      saveDaily({ dayIndex: today.dayIndex, guesses, recorded })
    } else {
      setUnlimited({ ...unlimited, guesses })

      if (nextStatus !== 'playing') {
        recordFinishedGame(won, guesses.length)
      }
    }

    if (revealTimer.current) window.clearTimeout(revealTimer.current)
    revealTimer.current = window.setTimeout(() => {
      setRevealingRow(null)
      revealTimer.current = null
    }, REVEAL_TOTAL)

    if (nextStatus !== 'playing') {
      if (endTimer.current) window.clearTimeout(endTimer.current)
      endTimer.current = window.setTimeout(() => {
        showToast(won ? 'Splendid!' : `The word was ${session.target}`)
        setStatsOpen(true)
        endTimer.current = null
      }, REVEAL_TOTAL + 120)
    }
  }

  function handleKey(key: string) {
    if (statsOpen || isRevealing) return

    if (status !== 'playing') {
      if (key === 'ENTER') {
        showToast(status === 'won' ? 'You already solved it!' : 'No more guesses!')
      }
      return
    }

    if (key === 'ENTER') {
      submitGuess()
      return
    }

    if (key === 'BACKSPACE') {
      setDrafts((current) => ({ ...current, [mode]: current[mode].slice(0, -1) }))
      return
    }

    if (/^[A-Z]$/.test(key)) {
      setDrafts((current) => {
        if (current[mode].length >= WORD_LENGTH) return current
        return { ...current, [mode]: current[mode] + key }
      })
    }
  }

  const handleKeyRef = useRef(handleKey)

  useEffect(() => {
    handleKeyRef.current = handleKey
  })

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return

      if (event.key === 'Enter') {
        event.preventDefault()
        handleKeyRef.current('ENTER')
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        handleKeyRef.current('BACKSPACE')
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        handleKeyRef.current(event.key.toUpperCase())
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function changeMode(next: Mode) {
    if (next === mode) return
    cancelPendingAnimations()
    setStatsOpen(false)
    setMode(next)
  }

  function startNewUnlimited() {
    cancelPendingAnimations()
    setStatsOpen(false)
    setUnlimited((current) => ({ target: getRandomWord(current.target), guesses: [] }))
    setDrafts((current) => ({ ...current, unlimited: '' }))
  }

  function buildShareText(): string {
    const header = mode === 'daily' ? `Miordle Daily ${today.dateKey}` : 'Miordle Unlimited'
    const score = status === 'won' ? `${session.guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`
    const grid = session.guesses
      .map((guess) =>
        evaluateGuess(guess, session.target)
          .map((state) => (state === 'correct' ? '🟩' : state === 'present' ? '🟨' : '⬛'))
          .join(''),
      )
      .join('\n')

    return `${header} ${score}\n\n${grid}`
  }

  async function copyShareText() {
    const text = buildShareText()

    try {
      await navigator.clipboard.writeText(text)
      showToast('Copied to clipboard')
      return
    } catch {
      // Clipboard API can be unavailable outside a secure context; fall through.
    }

    try {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.setAttribute('readonly', '')
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const copied = document.execCommand('copy')
      document.body.removeChild(textarea)
      showToast(copied ? 'Copied to clipboard' : 'Unable to copy')
    } catch {
      showToast('Unable to copy')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-zinc-50">
      <Header mode={mode} onModeChange={changeMode} onOpenStats={() => setStatsOpen(true)} />
      <Toast message={message} />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-2 pb-3 pt-2">
        <div className="flex flex-1 items-center justify-center py-2">
          <Board
            guesses={session.guesses}
            draft={draft}
            target={session.target}
            revealingRow={revealingRow}
            shakeRow={shake?.row ?? null}
          />
        </div>

        <Keyboard statuses={keyboardStatuses} onKey={handleKey} />

        {mode === 'unlimited' ? (
          <div className="mt-2 flex justify-center">
            <button
              type="button"
              onClick={startNewUnlimited}
              className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
            >
              New Word
            </button>
          </div>
        ) : null}
      </main>

      <StatsModal
        open={statsOpen}
        stats={stats}
        mode={mode}
        status={status}
        attempts={attempts}
        target={session.target}
        dateKey={today.dateKey}
        onClose={() => setStatsOpen(false)}
        onShare={copyShareText}
      />
    </div>
  )
}

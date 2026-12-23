import { useEffect, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { AccountModal } from './components/AccountModal'
import { AuthModal } from './components/AuthModal'
import { Board } from './components/Board'
import { Header } from './components/Header'
import { Keyboard } from './components/Keyboard'
import { LeaderboardModal } from './components/LeaderboardModal'
import { MainMenu } from './components/MainMenu'
import { PostGameModal } from './components/PostGameModal'
import { StatsModal } from './components/StatsModal'
import { Toast } from './components/Toast'
import { VALID_WORDS } from './data/words'
import { useNow } from './hooks/useNow'
import { isCloudEnabled } from './lib/cloudConfig'
import type { UserProfile } from './services/cloud'
import { loadCloud } from './services/cloudClient'
import { displayNameFor } from './utils/name'
import { getRandomWord, getToday, wordForDay } from './utils/dailyWord'
import { evaluateGuess, getKeyboardStatuses } from './utils/evaluateGuess'
import { MAX_GUESSES, WORD_LENGTH, getStatus } from './utils/game'
import {
  loadDaily,
  loadStats,
  loadUnlimited,
  recordGame,
  saveDaily,
  saveStats,
  saveUnlimited,
  type DailySave,
  type UnlimitedSave,
} from './utils/storage'
import { dailyElapsedMs, formatDuration } from './utils/time'
import type { GameStatus, Mode, StatsByMode, ToastMessage } from './types'

const REVEAL_STAGGER = 150
const FLIP_DURATION = 560
const REVEAL_TOTAL = (WORD_LENGTH - 1) * REVEAL_STAGGER + FLIP_DURATION

type View = 'menu' | Mode
type Modal = 'stats' | 'leaderboard' | 'auth' | 'account' | 'postgame' | null

export default function App() {
  const [today, setToday] = useState(getToday)
  const [stats, setStats] = useState<StatsByMode>(loadStats)
  const [view, setView] = useState<View>('menu')
  const [daily, setDaily] = useState<DailySave | null>(() => loadDaily(getToday().dayIndex))
  const [unlimited, setUnlimited] = useState<UnlimitedSave>(() => {
    return loadUnlimited() ?? { target: getRandomWord(), guesses: [] }
  })
  const [drafts, setDrafts] = useState<Record<Mode, string>>({ daily: '', unlimited: '' })
  const [revealingRow, setRevealingRow] = useState<number | null>(null)
  const [shake, setShake] = useState<{ row: number; nonce: number } | null>(null)
  const [message, setMessage] = useState<ToastMessage | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [authUser, setAuthUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  const revealTimer = useRef<number | null>(null)
  const shakeTimer = useRef<number | null>(null)
  const endTimer = useRef<number | null>(null)
  const statsRef = useRef(stats)
  const activeUidRef = useRef<string | null>(null)
  const authEventSeenRef = useRef(false)
  const authReturnRef = useRef<Modal>(null)
  const dayRef = useRef(today.dayIndex)

  const dailyTarget = wordForDay(today.dayIndex)
  const dailySave = daily && daily.dayIndex === today.dayIndex ? daily : null
  const dailyStatus: GameStatus | null = dailySave ? getStatus(dailySave.guesses, dailyTarget) : null
  const unlimitedStatus = getStatus(unlimited.guesses, unlimited.target)

  const timerActive =
    dailySave !== null &&
    dailyStatus === 'playing' &&
    dailySave.startedAt !== null &&
    (view === 'daily' || view === 'menu')
  const now = useNow(500, timerActive)
  const dailyElapsed = dailySave ? dailyElapsedMs(dailySave, now) : null

  const mode: Mode = view === 'unlimited' ? 'unlimited' : 'daily'
  const session =
    view === 'unlimited'
      ? { target: unlimited.target, guesses: unlimited.guesses }
      : { target: dailyTarget, guesses: dailySave?.guesses ?? [] }
  const draft = drafts[mode]
  const status: GameStatus = view === 'unlimited' ? unlimitedStatus : (dailyStatus ?? 'playing')
  const isRevealing = revealingRow !== null
  const attempts = session.guesses.length
  const keyboardStatuses = getKeyboardStatuses(session.guesses, session.target)
  const showResult = view !== 'menu' && status !== 'playing'
  const timerLabel =
    view === 'daily' && dailyElapsed !== null ? formatDuration(dailyElapsed) : null

  // Persist local state whenever it changes.
  useEffect(() => {
    saveStats(stats)
  }, [stats])

  useEffect(() => {
    statsRef.current = stats
  }, [stats])

  useEffect(() => {
    if (daily) saveDaily(daily)
  }, [daily])

  useEffect(() => {
    saveUnlimited(unlimited)
  }, [unlimited])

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

  // Keep "today" in sync with midnight Malaysia time while the app stays open.
  useEffect(() => {
    function refreshToday() {
      const next = getToday()
      setToday((previous) =>
        previous.dayIndex === next.dayIndex && previous.dateKey === next.dateKey
          ? previous
          : next,
      )
    }

    const interval = window.setInterval(refreshToday, 15_000)
    window.addEventListener('focus', refreshToday)
    document.addEventListener('visibilitychange', refreshToday)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', refreshToday)
      document.removeEventListener('visibilitychange', refreshToday)
    }
  }, [])

  // When the day rolls over, drop the old daily and return to the menu.
  useEffect(() => {
    if (dayRef.current === today.dayIndex) return
    dayRef.current = today.dayIndex
    cancelPendingAnimations()
    setDaily(loadDaily(today.dayIndex))
    setView((current) => (current === 'daily' ? 'menu' : current))
    showToast('A new daily puzzle is ready!')
  }, [today.dayIndex])

  // Auth state: sign out clears the profile; sign in loads/creates it and does
  // the one-time local stats upload.
  useEffect(() => {
    if (!isCloudEnabled) return

    let disposed = false
    let unsubscribe: (() => void) | null = null

    loadCloud()
      .then((cloud) => {
        if (disposed) return

        unsubscribe = cloud.observeAuth((user) => {
          const isFirstEvent = !authEventSeenRef.current
          authEventSeenRef.current = true
          activeUidRef.current = user?.uid ?? null
          setAuthUser(user)

          if (!user) {
            setProfile(null)
            return
          }

          if (!isFirstEvent) showToast(`Signed in as ${displayNameFor(user)}`)

          cloud
            .syncProfileOnLogin(user, statsRef.current.daily)
            .then((next) => {
              if (!next || activeUidRef.current !== user.uid) return
              setProfile(next)
            })
            .catch(() => {
              if (activeUidRef.current !== user.uid) return
              showToast('Couldn’t sync your profile')
            })
        })
      })
      .catch(() => {
        if (!disposed) showToast('Couldn’t load sign-in')
      })

    return () => {
      disposed = true
      unsubscribe?.()
    }
  }, [])

  // Submit the day's finished daily once the player is signed in. Idempotent
  // on the server, so retrying after a dropped connection is safe.
  useEffect(() => {
    if (!authUser || !profile || !dailySave) return
    if (dailySave.finishedAt === null || dailySave.submitted) return

    let cancelled = false
    const save = dailySave
    const finishedAt = dailySave.finishedAt
    const uid = authUser.uid
    const target = wordForDay(save.dayIndex)
    const payload = {
      solved: save.guesses.includes(target),
      attempts: save.guesses.length,
      timeMs: dailyElapsedMs(save, finishedAt) ?? 0,
    }

    loadCloud()
      .then((cloud) => cloud.submitDailyResult(uid, save.dayIndex, payload))
      .then((next) => {
        if (cancelled) return
        if (next) setProfile(next)
        setDaily((current) =>
          current && current.dayIndex === save.dayIndex && current.submitted === false
            ? { ...current, submitted: true }
            : current,
        )
      })
      .catch(() => {
        // Left unsubmitted; it will be retried on the next reload or sign-in.
      })

    return () => {
      cancelled = true
    }
  }, [authUser, profile, dailySave])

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

  function recordFinishedGame(targetMode: Mode, won: boolean, guessCount: number) {
    setStats((previous) => ({
      ...previous,
      [targetMode]: recordGame(previous[targetMode], {
        won,
        attempts: guessCount,
        mode: targetMode,
        dayIndex: today.dayIndex,
      }),
    }))
  }

  function submitGuess() {
    if (view === 'menu' || status !== 'playing' || isRevealing) return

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
    const finished = nextStatus !== 'playing'
    const rowIndex = session.guesses.length

    setDrafts((current) => ({ ...current, [mode]: '' }))
    setRevealingRow(rowIndex)

    if (view === 'daily' && dailySave) {
      let recorded = dailySave.recorded
      const finishTime = dailySave.finishedAt ?? Date.now()

      if (finished && !recorded) {
        recordFinishedGame('daily', won, guesses.length)
        recorded = true
      }

      setDaily({
        ...dailySave,
        guesses,
        recorded,
        startedAt: dailySave.startedAt ?? Date.now(),
        finishedAt: finished ? finishTime : dailySave.finishedAt,
      })
    } else if (view === 'unlimited') {
      setUnlimited({ ...unlimited, guesses })

      if (finished) {
        recordFinishedGame('unlimited', won, guesses.length)
      }
    }

    if (revealTimer.current) window.clearTimeout(revealTimer.current)
    revealTimer.current = window.setTimeout(() => {
      setRevealingRow(null)
      revealTimer.current = null
    }, REVEAL_TOTAL)

    if (finished) {
      if (endTimer.current) window.clearTimeout(endTimer.current)
      endTimer.current = window.setTimeout(() => {
        showToast(won ? 'Splendid!' : `The word was ${session.target}`)
        setModal(view === 'daily' ? 'postgame' : 'stats')
        endTimer.current = null
      }, REVEAL_TOTAL + 120)
    }
  }

  function handleKey(key: string) {
    if (key === 'ESCAPE') {
      if (modal === null && view !== 'menu') goBack()
      return
    }

    if (modal !== null || isRevealing || view === 'menu') return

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

      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return
      }

      if (event.key === 'Enter') {
        event.preventDefault()
        handleKeyRef.current('ENTER')
      } else if (event.key === 'Backspace') {
        event.preventDefault()
        handleKeyRef.current('BACKSPACE')
      } else if (event.key === 'Escape') {
        handleKeyRef.current('ESCAPE')
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        handleKeyRef.current(event.key.toUpperCase())
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function goBack() {
    cancelPendingAnimations()
    setView('menu')
  }

  function openAuth(returnTo: Modal) {
    authReturnRef.current = returnTo
    setModal('auth')
  }

  function closeAuth() {
    const returnTo = authReturnRef.current
    authReturnRef.current = null
    setModal(returnTo)
  }

  function enterDaily() {
    cancelPendingAnimations()
    if (dailySave) {
      const finished = getStatus(dailySave.guesses, dailyTarget) !== 'playing'
      if (dailySave.startedAt === null || (finished && dailySave.finishedAt === null)) {
        // Legacy saves have no timer; start it (or stop it immediately if the
        // round was already finished before the timer existed).
        const startedAt = dailySave.startedAt ?? Date.now()
        setDaily({
          ...dailySave,
          startedAt,
          finishedAt: dailySave.finishedAt ?? (finished ? startedAt : null),
        })
      }
    } else {
      setDaily({
        dayIndex: today.dayIndex,
        guesses: [],
        recorded: false,
        startedAt: Date.now(),
        finishedAt: null,
        submitted: false,
      })
    }
    setView('daily')
  }

  function enterUnlimited() {
    cancelPendingAnimations()
    setView('unlimited')
  }

  function startNewUnlimited() {
    cancelPendingAnimations()
    setUnlimited((current) => ({ target: getRandomWord(current.target), guesses: [] }))
    setDrafts((current) => ({ ...current, unlimited: '' }))
  }

  async function handleSignOut() {
    setModal(null)
    try {
      const cloud = await loadCloud()
      await cloud.signOutUser()
      showToast('Signed out')
    } catch {
      showToast('Couldn’t sign out')
    }
  }

  function buildShareText(): string {
    const shareMode: Mode = view === 'unlimited' ? 'unlimited' : 'daily'
    const header = shareMode === 'daily' ? `Miordle Daily ${today.dateKey}` : 'Miordle Unlimited'
    const shareTime = shareMode === 'daily' && dailySave ? dailyElapsedMs(dailySave, now) : null
    const score =
      status === 'won'
        ? `${session.guesses.length}/${MAX_GUESSES}${
            shareTime !== null ? ` · ${formatDuration(shareTime)}` : ''
          }`
        : `X/${MAX_GUESSES}`
    const grid = session.guesses
      .map((guess) =>
        evaluateGuess(guess, session.target)
          .map((state) => (state === 'correct' ? '🟩' : state === 'present' ? '🟨' : '⬛'))
          .join(''),
      )
      .join('\n')
    const url = `${window.location.origin}${window.location.pathname}`

    return `${header} ${score}\n\n${grid}\n\n${url}`
  }

  async function shareResult() {
    const text = buildShareText()

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text })
        showToast('Shared!')
        return
      } catch (error) {
        // Cancelled shares are not failures; fall through to copying on other errors.
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }

    await copyShareText(text)
  }

  async function copyShareText(text: string) {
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

  const accountLabel = authUser ? (profile?.displayName ?? displayNameFor(authUser)) : null
  const boardRefreshKey = `${dailySave?.submitted ? 1 : 0}:${profile?.totalSolved ?? 0}:${profile?.totalPoints ?? 0}`
  const dailyResultTime = dailySave ? dailyElapsedMs(dailySave, now) : null

  return (
    <div className="flex min-h-dvh flex-col bg-zinc-950 text-zinc-50">
      <Header
        view={view}
        cloudEnabled={isCloudEnabled}
        timerLabel={timerLabel}
        accountLabel={accountLabel}
        onBack={goBack}
        onOpenStats={() => setModal('stats')}
        onOpenLeaderboard={() => setModal('leaderboard')}
        onAccount={() => (authUser ? setModal('account') : openAuth(null))}
      />
      <Toast message={message} />

      {view === 'menu' ? (
        <MainMenu
          today={today}
          daily={dailySave}
          unlimited={unlimited}
          now={now}
          cloudEnabled={isCloudEnabled}
          onPlayDaily={enterDaily}
          onPlayUnlimited={enterUnlimited}
          onOpenStats={() => setModal('stats')}
          onOpenLeaderboard={() => setModal('leaderboard')}
        />
      ) : (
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

          {view === 'unlimited' ? (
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
      )}

      <StatsModal
        open={modal === 'stats'}
        statsByMode={stats}
        mode={mode}
        status={status}
        attempts={attempts}
        target={session.target}
        dateKey={today.dateKey}
        showResult={showResult}
        onClose={() => setModal(null)}
        onShare={shareResult}
      />

      <PostGameModal
        open={modal === 'postgame'}
        today={today}
        status={dailyStatus ?? 'playing'}
        attempts={dailySave?.guesses.length ?? 0}
        target={dailyTarget}
        timeMs={dailyResultTime}
        user={authUser}
        profile={profile}
        cloudEnabled={isCloudEnabled}
        submitted={dailySave?.submitted ?? false}
        refreshKey={boardRefreshKey}
        onClose={() => setModal(null)}
        onShare={shareResult}
        onSignIn={() => openAuth('postgame')}
        onOpenStats={() => setModal('stats')}
        onOpenLeaderboard={() => setModal('leaderboard')}
      />

      {isCloudEnabled ? (
        <>
          <LeaderboardModal
            open={modal === 'leaderboard'}
            today={today}
            user={authUser}
            profile={profile}
            onClose={() => setModal(null)}
            onSignIn={() => openAuth('leaderboard')}
            refreshKey={boardRefreshKey}
          />
          <AuthModal open={modal === 'auth'} onClose={closeAuth} />
          {authUser ? (
            <AccountModal
              open={modal === 'account'}
              user={authUser}
              profile={profile}
              onClose={() => setModal(null)}
              onSignOut={handleSignOut}
            />
          ) : null}
        </>
      ) : null}
    </div>
  )
}

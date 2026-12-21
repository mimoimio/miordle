export type LetterState = 'correct' | 'present' | 'absent' | 'empty'

export type Mode = 'daily' | 'unlimited'

export type GameStatus = 'playing' | 'won' | 'lost'

export interface Stats {
  played: number
  wins: number
  winPercentage: number
  currentStreak: number
  maxStreak: number
  guessDistribution: number[]
  lastDailyIndex: number | null
}

export type StatsByMode = Record<Mode, Stats>

export interface ToastMessage {
  id: number
  text: string
}

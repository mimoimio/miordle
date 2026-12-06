import answersRaw from './wordle-answers-alphabetical.txt?raw'
import guessesRaw from './wordle-allowed-guesses.txt?raw'

function normalize(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((word) => word.trim().toUpperCase())
    .filter((word) => /^[A-Z]{5}$/.test(word))
}

export const ANSWERS: string[] = Array.from(new Set(normalize(answersRaw)))

export const VALID_WORDS: Set<string> = new Set<string>([
  ...ANSWERS,
  ...normalize(guessesRaw),
])

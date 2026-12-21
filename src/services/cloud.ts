import type { User } from 'firebase/auth'
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth'
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  where,
  type DocumentData,
  type Firestore,
} from 'firebase/firestore'
import { firebaseAuth, firestore } from '../lib/firebase'
import { isCloudEnabled } from '../lib/cloudConfig'
import type { Stats } from '../types'
import { pointsForAttempts, pointsFromDistribution } from '../utils/game'
import { displayNameFor } from '../utils/name'

const USERS = 'users'
const DAILY_RESULTS = 'dailyResults'
const DAILY_ENTRIES = 'entries'

export const MAX_BOARD_ROWS = 50

export interface UserProfile {
  uid: string
  displayName: string
  totalSolved: number
  totalPoints: number
  createdAt: number
  migrated: boolean
}

export interface DailyBoardRow {
  uid: string
  name: string
  attempts: number
  timeMs: number
}

export interface DailyStanding {
  played: boolean
  solved: boolean
  rank: number | null
  attempts: number | null
  timeMs: number | null
}

export type LifetimeBoard = 'solved' | 'points'

export interface LifetimeBoardRow {
  uid: string
  name: string
  value: number
}

export interface DailyResultInput {
  solved: boolean
  attempts: number
  timeMs: number
}

// Set right before creating an email/password account so the first profile
// write uses the name the user picked instead of the email prefix.
let pendingSignupName: string | null = null

function requireAuth() {
  if (!firebaseAuth) throw new Error('Firebase is not configured')
  return firebaseAuth
}

function requireDb(): Firestore {
  if (!firestore) throw new Error('Firebase is not configured')
  return firestore
}

function toSafeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

function toSafeName(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 40) : 'Player'
}

function toProfile(uid: string, data: DocumentData): UserProfile {
  return {
    uid,
    displayName: toSafeName(data.displayName),
    totalSolved: toSafeInt(data.totalSolved),
    totalPoints: toSafeInt(data.totalPoints),
    createdAt: toSafeInt(data.createdAt),
    migrated: data.migrated === true,
  }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export function observeAuth(callback: (user: User | null) => void): () => void {
  if (!firebaseAuth) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(firebaseAuth, callback)
}

export async function signInWithGoogle(): Promise<void> {
  const provider = new GoogleAuthProvider()
  await signInWithPopup(requireAuth(), provider)
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(requireAuth(), email, password)
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<void> {
  pendingSignupName = name
  try {
    const credential = await createUserWithEmailAndPassword(requireAuth(), email, password)
    await updateProfile(credential.user, { displayName: name })
  } catch (error) {
    pendingSignupName = null
    throw error
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(requireAuth())
}

// ---------------------------------------------------------------------------
// Profile + first-login upload
// ---------------------------------------------------------------------------

/**
 * Loads the signed-in user's profile, creating it on first login. On that first
 * login, existing local daily stats are uploaded into the lifetime counters
 * (solved = local wins, points reconstructed from the guess distribution).
 */
export async function syncProfileOnLogin(
  user: User,
  localDaily: Stats,
): Promise<UserProfile | null> {
  if (!isCloudEnabled) return null

  const db = requireDb()
  const userRef = doc(db, USERS, user.uid)
  const nameOverride = pendingSignupName
  pendingSignupName = null
  const fallbackName = toSafeName(nameOverride ?? displayNameFor(user))

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(userRef)
    const existing = snapshot.data()

    if (existing) {
      if (existing.migrated === true) return toProfile(user.uid, existing)

      // Profile created previously but the local upload never completed.
      const update = {
        totalSolved: toSafeInt(existing.totalSolved) + localDaily.wins,
        totalPoints:
          toSafeInt(existing.totalPoints) + pointsFromDistribution(localDaily.guessDistribution),
        migrated: true,
      }
      transaction.update(userRef, update)
      return toProfile(user.uid, { ...existing, ...update })
    }

    const fresh = {
      displayName: fallbackName,
      totalSolved: localDaily.wins,
      totalPoints: pointsFromDistribution(localDaily.guessDistribution),
      createdAt: Date.now(),
      migrated: true,
    }
    transaction.set(userRef, fresh)
    return { uid: user.uid, ...fresh }
  })
}

// ---------------------------------------------------------------------------
// Daily results
// ---------------------------------------------------------------------------

function dailyEntries(db: Firestore, dayIndex: number) {
  return collection(db, DAILY_RESULTS, String(dayIndex), DAILY_ENTRIES)
}

/**
 * Stores the day's first finished daily result (win or loss) for the signed-in
 * player and updates lifetime counters on a win. Safe to retry: if a result
 * already exists for this player and day it is left untouched.
 */
export async function submitDailyResult(
  uid: string,
  dayIndex: number,
  result: DailyResultInput,
): Promise<UserProfile | null> {
  if (!isCloudEnabled) return null

  const db = requireDb()
  const userRef = doc(db, USERS, uid)
  const resultRef = doc(db, DAILY_RESULTS, String(dayIndex), DAILY_ENTRIES, uid)

  return runTransaction(db, async (transaction) => {
    const userSnapshot = await transaction.get(userRef)
    const userData = userSnapshot.data()
    if (!userData) return null

    const existingResult = await transaction.get(resultRef)
    if (existingResult.exists()) return toProfile(uid, userData)

    const name = toSafeName(userData.displayName)
    const solved =
      result.solved && Number.isInteger(result.attempts) && result.attempts >= 1 && result.attempts <= 6

    if (!solved) {
      transaction.set(resultRef, {
        solved: false,
        attempts: 0,
        timeMs: 0,
        name,
        createdAt: Date.now(),
      })
      return toProfile(uid, userData)
    }

    const attempts = result.attempts
    const timeMs = Math.max(0, Math.round(result.timeMs))
    transaction.set(resultRef, {
      solved: true,
      attempts,
      timeMs,
      name,
      createdAt: Date.now(),
    })

    const totalSolved = toSafeInt(userData.totalSolved) + 1
    const totalPoints = toSafeInt(userData.totalPoints) + pointsForAttempts(attempts)
    transaction.update(userRef, { totalSolved, totalPoints })
    return toProfile(uid, { ...userData, totalSolved, totalPoints })
  })
}

export async function fetchDailyBoard(dayIndex: number): Promise<DailyBoardRow[]> {
  if (!isCloudEnabled) return []

  const db = requireDb()
  const snapshot = await getDocs(
    query(
      dailyEntries(db, dayIndex),
      where('solved', '==', true),
      orderBy('attempts', 'asc'),
      orderBy('timeMs', 'asc'),
      limit(MAX_BOARD_ROWS),
    ),
  )

  return snapshot.docs.map((entry) => {
    const data = entry.data()
    return {
      uid: entry.id,
      name: toSafeName(data.name),
      attempts: toSafeInt(data.attempts),
      timeMs: toSafeInt(data.timeMs),
    }
  })
}

export async function fetchMyDailyStanding(
  uid: string,
  dayIndex: number,
): Promise<DailyStanding> {
  const empty: DailyStanding = {
    played: false,
    solved: false,
    rank: null,
    attempts: null,
    timeMs: null,
  }
  if (!isCloudEnabled) return empty

  const db = requireDb()
  const mySnapshot = await getDoc(doc(db, DAILY_RESULTS, String(dayIndex), DAILY_ENTRIES, uid))
  const myData = mySnapshot.data()
  if (!myData) return empty
  if (myData.solved !== true) return { ...empty, played: true }

  const attempts = toSafeInt(myData.attempts)
  const timeMs = toSafeInt(myData.timeMs)
  const base = dailyEntries(db, dayIndex)
  const [fewerAttempts, fasterWithSameAttempts] = await Promise.all([
    getCountFromServer(
      query(
        base,
        where('solved', '==', true),
        where('attempts', '<', attempts),
        orderBy('attempts', 'asc'),
        orderBy('timeMs', 'asc'),
      ),
    ),
    getCountFromServer(
      query(
        base,
        where('solved', '==', true),
        where('attempts', '==', attempts),
        where('timeMs', '<', timeMs),
      ),
    ),
  ])

  return {
    played: true,
    solved: true,
    rank: 1 + fewerAttempts.data().count + fasterWithSameAttempts.data().count,
    attempts,
    timeMs,
  }
}

// ---------------------------------------------------------------------------
// Lifetime boards
// ---------------------------------------------------------------------------

function lifetimeField(board: LifetimeBoard): 'totalSolved' | 'totalPoints' {
  return board === 'solved' ? 'totalSolved' : 'totalPoints'
}

export async function fetchLifetimeBoard(board: LifetimeBoard): Promise<LifetimeBoardRow[]> {
  if (!isCloudEnabled) return []

  const db = requireDb()
  const field = lifetimeField(board)
  const snapshot = await getDocs(
    query(collection(db, USERS), where(field, '>', 0), orderBy(field, 'desc'), limit(MAX_BOARD_ROWS)),
  )

  return snapshot.docs.map((entry) => {
    const data = entry.data()
    return {
      uid: entry.id,
      name: toSafeName(data.displayName),
      value: toSafeInt(data[field]),
    }
  })
}

/** 1-based rank for a lifetime value; ties share the better rank. */
export async function fetchMyLifetimeRank(
  myValue: number,
  board: LifetimeBoard,
): Promise<number | null> {
  if (!isCloudEnabled || myValue <= 0) return null

  const db = requireDb()
  const field = lifetimeField(board)
  const snapshot = await getCountFromServer(
    query(collection(db, USERS), where(field, '>', myValue)),
  )
  return 1 + snapshot.data().count
}

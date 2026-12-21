const env = import.meta.env

/**
 * The app is fully playable without Firebase. Accounts and leaderboards switch
 * on once the VITE_FIREBASE_* variables are present (see README).
 */
export const isCloudEnabled = Boolean(
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID,
)

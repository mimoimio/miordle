import { isCloudEnabled } from '../lib/cloudConfig'

export type CloudModule = typeof import('./cloud')

let cloudPromise: Promise<CloudModule> | null = null

/**
 * Lazily loads Firebase and the cloud services, so players who never touch
 * accounts or leaderboards don't download the Firebase SDK up front.
 */
export function loadCloud(): Promise<CloudModule> {
  if (!isCloudEnabled) return Promise.reject(new Error('Firebase is not configured'))

  if (!cloudPromise) {
    cloudPromise = import('./cloud').catch((error: unknown) => {
      cloudPromise = null
      throw error
    })
  }
  return cloudPromise
}

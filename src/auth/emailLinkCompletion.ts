import { legacyEmail } from '../../functions/src/schemas'
import {
  Auth,
  isSignInWithEmailLink,
  signInWithEmailLink,
  User,
} from 'firebase/auth'

/**
 * An email sign-in link's code is single-use. React StrictMode (and any
 * remount) runs effects more than once, so completion must be idempotent:
 * every caller for the same URL shares one in-flight (or settled) promise.
 */
const completions = new Map<string, Promise<unknown>>()

export const runOncePerKey = <T>(
  key: string,
  run: () => Promise<T>
): Promise<T> => {
  const existing = completions.get(key)
  if (existing !== undefined) return existing as Promise<T>
  const started = run()
  completions.set(key, started)
  return started
}

/** Test seam only */
export const resetEmailLinkCompletions = () => completions.clear()

export const isEmailLinkUrl = (auth: Auth, href: string) =>
  isSignInWithEmailLink(auth, href)

const getEmail = () =>
  legacyEmail.parse(
    window.localStorage.getItem('emailForSignIn') ??
      window.prompt('Please provide your email for confirmation')
  )

/** Completes the sign-in at most once per link URL (prompting at most once) */
export const completeEmailLinkSignIn = (
  auth: Auth,
  href: string
): Promise<User> =>
  runOncePerKey(href, async () => {
    const { user } = await signInWithEmailLink(auth, getEmail(), href)
    return user
  })

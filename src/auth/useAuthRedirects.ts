import { useRouter } from 'next/router'
import { useEffect, useRef } from 'react'

import { useAuth } from './useAuth'

/**
 * Pushes to `redirectUri` once auth has settled and `shouldRedirect` holds,
 * at most once per (redirectUri, shouldRedirect) transition.
 */
const useRedirectWhenSettled = (
  redirectUri: string,
  shouldRedirect: (user: ReturnType<typeof useAuth>['user']) => boolean
) => {
  const router = useRouter()
  const { authLoading, user } = useAuth()
  const redirectedTo = useRef<string | null>(null)
  const should = shouldRedirect(user)

  useEffect(() => {
    if (authLoading || !should) {
      redirectedTo.current = null
      return
    }
    if (redirectedTo.current === redirectUri) return
    redirectedTo.current = redirectUri
    router.push(redirectUri).catch((e) => {
      console.error(e)
    })
  }, [authLoading, redirectUri, router, should])
}

export const useRedirectIfNotAuthenticated = (redirectUri: string) =>
  useRedirectWhenSettled(redirectUri, (user) => user === null)

export const useRedirectIfLoggedIn = (redirectUri: string) =>
  useRedirectWhenSettled(redirectUri, (user) => user !== null)

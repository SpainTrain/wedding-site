import { z } from 'zod'
import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut, User } from 'firebase/auth'

import { getFirebase } from '../config'
import { AppUser, Claims } from './authSchemas'
import { completeEmailLinkSignIn, isEmailLinkUrl } from './emailLinkCompletion'

const getAuth = () => getFirebase().auth

const mapUserData = async (
  user: Omit<User, 'providerData'>
): Promise<z.infer<typeof AppUser>> => {
  const { uid, email, phoneNumber, photoURL, displayName } = user
  const token = await user.getIdToken(true)
  const tokenResult = await user.getIdTokenResult(true)

  // Validation
  if (email === null) {
    throw new Error('Email null')
  }
  const claims = Claims.parse(tokenResult.claims)

  return {
    id: uid,
    email,
    token,
    claims,
    ...(phoneNumber === null ? {} : { mobile: phoneNumber }),
    ...(photoURL === null ? {} : { photoURL }),
    ...(displayName === null ? {} : { displayName }),
  }
}

export const useFirebaseAuth = () => {
  const [user, setUser] = useState<z.infer<typeof AppUser> | null>(null)
  const [authLoading, setLoading] = useState(true)

  const auth = getAuth()

  const logout = async () => {
    return signOut(getAuth()).catch((e) => {
      console.error(e)
    })
  }

  useEffect(() => {
    // Effects can run more than once (StrictMode); `cancelled` makes the
    // abandoned run inert, and the email-link completion is shared (see
    // emailLinkCompletion.ts) so the single-use code is only spent once.
    let cancelled = false
    let latest = 0

    // While an email-link sign-in is in flight, the initial `null` auth state
    // is not "signed out", just "not yet": keep loading until it settles.
    let linkInFlight = isEmailLinkUrl(auth, window.location.href)

    const authStateChangedAsync = async (userToken: User | null) => {
      const seq = ++latest
      if (userToken === null) {
        if (linkInFlight) return
        setUser(null)
        setLoading(false)
        return
      }
      setLoading(true)
      const mapped = await mapUserData(userToken)
      if (cancelled || seq !== latest) return
      setUser(mapped)
      setLoading(false)
    }

    const cancelAuthListener = onAuthStateChanged(auth, (userToken) => {
      authStateChangedAsync(userToken).catch((e) => {
        console.error(e)
      })
    })

    if (linkInFlight) {
      void completeEmailLinkSignIn(auth, window.location.href)
        .catch((e) => {
          console.error(e)
        })
        .then(() => {
          linkInFlight = false
          if (cancelled) return
          // Success: the auth listener delivers the user. Failure (or no
          // user): settle as signed out so redirects can proceed.
          if (auth.currentUser === null) {
            setUser(null)
            setLoading(false)
          }
        })
    }

    return () => {
      cancelled = true
      cancelAuthListener()
    }
  }, [auth])

  return { user, logout, authLoading }
}

import React, { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { useRollbar } from '@rollbar/react'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import GoogleIcon from '@mui/icons-material/Google'

import { getFirebase } from '../../config'

// User dismissed the popup (or a newer popup superseded it): not an error.
const IGNORED_ERROR_CODES = [
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]

type Props = {
  signInSuccessUrl: string
  heading: string
}

export const SignInScreen = ({ signInSuccessUrl, heading }: Props) => {
  const router = useRouter()
  const rollbar = useRollbar()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const onClick = async () => {
    setPending(true)
    setError(null)
    try {
      await signInWithPopup(getFirebase().auth, new GoogleAuthProvider())
      // useRedirectIfLoggedIn may already have navigated; don't push twice.
      if (window.location.pathname !== signInSuccessUrl) {
        await router.push(signInSuccessUrl)
      }
    } catch (err) {
      const code = (err as { code?: string } | null)?.code
      if (code && IGNORED_ERROR_CODES.includes(code)) {
        return
      }
      rollbar.error('Google sign-in failed', err as Error)
      if (mounted.current) {
        setError('Sign-in failed. Please try again.')
      }
    } finally {
      if (mounted.current) {
        setPending(false)
      }
    }
  }

  return (
    <div>
      <Typography variant="h3">{heading}</Typography>
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
      <Button
        variant="contained"
        startIcon={<GoogleIcon />}
        onClick={() => void onClick()}
        disabled={pending}
        sx={{ mt: 2 }}
      >
        {'Sign in with Google'}
      </Button>
    </div>
  )
}

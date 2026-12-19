import type { Page } from '@playwright/test'

import { AUTH_HOST, PROJECT_ID } from './constants'
import { expect } from './fixtures'
import { ADMIN_USER } from './seed'

interface OobCode {
  email: string
  oobCode: string
  oobLink: string
  requestType: string
}

/** Latest sign-in link the Auth emulator "emailed" to this address */
export const getLatestSignInLink = async (email: string) => {
  const res = await fetch(
    `http://${AUTH_HOST}/emulator/v1/projects/${PROJECT_ID}/oobCodes`
  )
  const { oobCodes } = (await res.json()) as { oobCodes: OobCode[] }
  const mine = oobCodes.filter(
    (c) => c.email === email && c.requestType === 'EMAIL_SIGNIN'
  )
  const latest = mine[mine.length - 1]
  if (latest === undefined) throw new Error(`No sign-in link for ${email}`)
  return latest.oobLink
}

/**
 * Real guest flow: ask for the email link on /guest/login, then open the link
 * the emulator captured. Resolves once the app has left the login pages.
 */
export const loginAsGuest = async (page: Page, email: string) => {
  await page.goto('/guest/login')
  await page.getByLabel('Email Address').fill(email)
  await page.getByRole('button', { name: 'Email Me Link' }).click()
  await expect(page.getByText('Email Sent!')).toBeVisible()

  // The emulator's link points at its own handler, which redirects to
  // continueUrl (/guest) with oobCode params, where the app completes
  // signInWithEmailLink.
  await page.goto(await getLatestSignInLink(email))
}

/**
 * Admin login through the real FirebaseUI Google popup. The Auth emulator
 * answers the popup with its fake Google account chooser; the seeded admin
 * (google.com provider + `admin` custom claim) is picked there.
 */
export const loginAsGoogleUser = async (
  page: Page,
  user: { displayName: string; email: string } = ADMIN_USER,
  startPath = '/admin/login'
) => {
  await page.goto(startPath)
  const popupPromise = page.waitForEvent('popup')
  // Loose on purpose: firebaseui's button today, a plain button later
  await page.getByRole('button', { name: /sign in with google/i }).click()
  const popup = await popupPromise

  // Emulator widget: choose the pre-existing account, by its email
  await popup
    .getByText(user.email, { exact: false })
    .first()
    .click({ timeout: 20_000 })
  // (the popup closes itself once the credential is handed back)
  await popup.waitForEvent('close').catch(() => undefined)
}

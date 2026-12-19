/**
 * The guest email-link login, in BOTH run modes (see playwright.e2e.config.ts):
 * production build and `next dev`. Dev matters here: React 18's StrictMode
 * double-invokes effects only in development, and the effect in
 * src/auth/useFirebaseAuth.ts that completes `signInWithEmailLink` consumes a
 * single-use oobCode. The second invocation is expected to fail after the
 * React 18 upgrade, and this test is what must catch that.
 */
import { expect, test } from './fixtures'
import { loginAsGuest } from './auth'
import { EVENTS, GUESTS } from './seed'

test('guest email-link login completes (single-use oobCode, effect runs once per mount)', async ({
  page,
}) => {
  await loginAsGuest(page, GUESTS['guest-alice'].email)

  // /guest -> /guest/<id> once the guest record is found by email
  await page.waitForURL('**/guest/guest-alice')
  await expect(page.getByRole('tab', { name: 'Overview' })).toBeVisible()
  await expect(page.getByText('See you September 10!')).toBeVisible()
  // Still there, not bounced back to the login page
  expect(new URL(page.url()).pathname).toBe('/guest/guest-alice')

  // Walk the other tabs once, so `next dev` (where React logs its warnings)
  // exercises their rendering too
  await page.getByRole('tab', { name: 'Itinerary' }).click()
  await expect(
    page.getByText(EVENTS['event-ceremony'].name, { exact: true })
  ).toBeVisible()
  await page.getByRole('tab', { name: 'My Guests' }).click()
  await expect(
    page.getByRole('heading', { name: 'Bob Anderson' })
  ).toBeVisible()
})

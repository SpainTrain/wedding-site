/**
 * Boots the PRODUCTION build in a real browser. Jest never renders pages, so
 * this is the only check that the shipped bundle (next, react, MUI/emotion,
 * firebase, firebaseui, rollbar, FullStory) actually starts and renders. It's
 * the functional check for runtime-dependency bumps.
 *
 * Hermetic: every non-localhost request is aborted, so Firebase, FullStory,
 * Rollbar and remote images never hit the network. Firebase Auth resolves
 * "no user" locally (IndexedDB), so signed-out pages render without network.
 */
import { expect, test } from '@playwright/test'

const isLocal = (url: string) =>
  ['localhost', '127.0.0.1'].includes(new URL(url).hostname)

let pageErrors: Error[]

test.beforeEach(async ({ page }) => {
  pageErrors = []
  page.on('pageerror', (err) => pageErrors.push(err))
  await page.route('**/*', (route) =>
    isLocal(route.request().url()) ? route.continue() : route.abort()
  )
})

test.afterEach(() => {
  expect(pageErrors).toEqual([])
})

test('/ renders the landing page', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle("Holly & Mike's Wedding - 10 Sept 2022")
  await expect(page.getByText('H & M')).toBeVisible()
  await expect(page.getByText('10 September 2022')).toBeVisible()
  await expect(page.getByText('Wintergreen Resort, Virginia')).toBeVisible()
  await expect(page.getByRole('link', { name: /Guest RSVP/ })).toHaveAttribute(
    'href',
    '/guest/login'
  )
})

test('/guest/login renders the guest login form', async ({ page }) => {
  await page.goto('/guest/login')

  await expect(page).toHaveTitle('Login')
  await expect(
    page.getByRole('heading', { name: 'Access Your Guest Account' })
  ).toBeVisible()
  await expect(page.getByLabel('Email Address')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Email Me Link' })
  ).toBeVisible()
  await expect(page.getByText('RSVP for Events')).toBeVisible()
})

test('/admin/login renders the FirebaseUI sign-in', async ({ page }) => {
  await page.goto('/admin/login')

  await expect(page).toHaveTitle('Login')
  await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible()
  // FirebaseUI widget mounted and rendered its Google button
  await expect(
    page.getByRole('button', { name: /sign in with google/i })
  ).toBeVisible()
  await expect(page.getByText(/sign in with google/i)).toBeVisible()
})

test('/admin redirects signed-out visitors to /admin/login', async ({
  page,
}) => {
  await page.goto('/admin')

  await page.waitForURL('**/admin/login')
  await expect(page.getByRole('heading', { name: 'Admin Login' })).toBeVisible()
})

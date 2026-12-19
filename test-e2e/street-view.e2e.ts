/**
 * The Street View callable (src/functions.ts) needs the Functions emulator,
 * which these tests don't run. Everywhere else it is mocked (see fixtures.ts);
 * here it is genuinely unreachable, and the page must carry on regardless.
 */
import { expect, test } from './fixtures'
import { loginAsGoogleUser } from './auth'
import { EVENTS } from './seed'

test('a failing Street View callable does not take the page down', async ({
  page,
  context,
}) => {
  // Later routes win: refuse the callable like a missing Functions emulator
  await context.route('**/getStreetViewStatic', (route) => route.abort())

  await loginAsGoogleUser(page)
  await page.waitForURL('**/admin')
  await page.getByRole('tab', { name: 'Events' }).click()

  // Events still render (with the placeholder image) and tabs still work
  await expect(
    page.getByText(EVENTS['event-rehearsal'].name, { exact: true })
  ).toBeVisible()
  await expect(
    page.getByText(EVENTS['event-brunch'].name, { exact: true })
  ).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Events' })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  // The hook catches the callable's failure and reports it to Rollbar, so no
  // unhandled rejection reaches the page; the fixture fails the test if one does.
})

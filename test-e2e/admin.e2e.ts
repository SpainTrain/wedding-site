import { expect, test } from './fixtures'
import { loginAsGoogleUser } from './auth'
import { adminDb, EVENTS, GUESTS, INVITEES, NON_ADMIN_USER } from './seed'

test.describe('signed out', () => {
  test('/admin redirects to /admin/login', async ({ page }) => {
    await page.goto('/admin')
    await page.waitForURL('**/admin/login')
    await expect(
      page.getByRole('heading', { name: 'Admin Login' })
    ).toBeVisible()
  })

  test('/guest redirects to /guest/login', async ({ page }) => {
    await page.goto('/guest')
    await page.waitForURL('**/guest/login')
    await expect(
      page.getByRole('heading', { name: 'Access Your Guest Account' })
    ).toBeVisible()
  })
})

test.describe('signed in as a non-admin', () => {
  test('/admin redirects to /guest (useEnsureAdmin)', async ({ page }) => {
    await loginAsGoogleUser(page, NON_ADMIN_USER)
    // The non-admin lands on /admin (post-login redirect), then is bounced
    await page.waitForURL(/\/guest/)
    await expect(page.getByRole('tab', { name: 'Invitees' })).toHaveCount(0)

    // Same thing on a cold load of /admin
    await page.goto('/admin')
    await page.waitForURL(/\/guest/)
    await expect(page.getByRole('tab', { name: 'Invitees' })).toHaveCount(0)
  })
})

test.describe('signed in as admin (Google popup, Auth emulator)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsGoogleUser(page)
    await page.waitForURL('**/admin')
  })

  test('shows the four tabs', async ({ page }) => {
    for (const name of ['Invitees', 'Addressees', 'Guests', 'Events']) {
      await expect(page.getByRole('tab', { name })).toBeVisible()
    }
    await expect(page.getByRole('tab', { name: 'Invitees' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
  })

  test('Invitees tab renders seeded invitees', async ({ page }) => {
    await expect(
      page
        .getByRole('grid')
        .getByText(INVITEES['inv-anderson'].name, { exact: true })
    ).toBeVisible()
    await expect(
      page
        .getByRole('grid')
        .getByText(INVITEES['inv-brown'].email, { exact: true })
    ).toBeVisible()
  })

  test('Addressees tab renders seeded addressees', async ({ page }) => {
    await page.getByRole('tab', { name: 'Addressees' }).click()
    await expect(
      page
        .getByRole('grid')
        .getByText(INVITEES['inv-anderson'].addressee, { exact: true })
    ).toBeVisible()
    await expect(
      page
        .getByRole('grid')
        .getByText(INVITEES['inv-brown'].addressee, { exact: true })
    ).toBeVisible()
  })

  test('Guests tab renders seeded guests; Add Guest dialog opens and closes', async ({
    page,
  }) => {
    await page.getByRole('tab', { name: 'Guests' }).click()
    await expect(
      page
        .getByRole('grid')
        .getByText(GUESTS['guest-bob'].firstName, { exact: true })
    ).toBeVisible()
    await expect(
      page
        .getByRole('grid')
        .getByText(GUESTS['guest-dana'].email, { exact: true })
    ).toBeVisible()

    // Dana's invitee has room for one more guest, so "Add Guest" is enabled
    await page
      .getByRole('row', { name: /Dana/ })
      .getByRole('menuitem', { name: 'Add Guest' })
      .or(
        page
          .getByRole('row', { name: /Dana/ })
          .getByRole('button', { name: 'Add Guest' })
      )
      .click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Add New Guest')).toBeVisible()
    await expect(dialog.getByLabel('First Name')).toBeVisible()

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
  })

  test('Events tab renders seeded events; event form dialog has a date-time picker', async ({
    page,
  }) => {
    await page.getByRole('tab', { name: 'Events' }).click()
    for (const event of Object.values(EVENTS)) {
      await expect(page.getByText(event.name, { exact: true })).toBeVisible()
    }

    await page.getByRole('button', { name: 'New Event' }).click()
    const dialog = page.getByRole('dialog', { name: /event/i })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByLabel('Event Name')).toBeVisible()
    // newer MUI X renders a labelled group plus a hidden input: both match
    await expect(dialog.getByLabel('Start Date/Time').first()).toBeVisible()
    // newer MUI X renders a labelled group plus a hidden input: both match
    await expect(dialog.getByLabel('End Date/Time').first()).toBeVisible()

    // The picker itself opens from its calendar button (name is
    // "Choose date, ..." in MUI X; matched loosely)
    await dialog
      .getByRole('button', { name: /choose date/i })
      .first()
      .click()
    await expect(
      page.getByRole('button', { name: /next month/i })
    ).toBeVisible()
    await page.keyboard.press('Escape')

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
  })

  test('editing one Guests grid cell leaves every other field unchanged', async ({
    page,
  }) => {
    // Guard for zod 4: `.partial()` applies `.default()`s, which would have
    // wiped RSVP/invite fields on a single-cell edit
    const alice = adminDb().doc('guests/guest-alice')
    await alice.update({
      eventsAttending: ['event-ceremony'],
      eventsRegretting: ['event-brunch'],
    })
    const before = (await alice.get()).data()
    expect(before).toMatchObject({
      eventsInvited: GUESTS['guest-alice'].eventsInvited,
      eventsAttending: ['event-ceremony'],
      eventsRegretting: ['event-brunch'],
      dinnerChoice: 'Seafood',
      vaxRequirementDisposition: 'Accepted',
    })

    try {
      await page.getByRole('tab', { name: 'Guests' }).click()
      const cell = page.locator(
        '[role="row"][data-id="guest-alice"] [data-field="lastName"]'
      )
      await cell.dblclick()
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('Andersonedited')
      await page.keyboard.press('Enter')

      await expect
        .poll(async () => (await alice.get()).get('lastName') as unknown)
        .toBe('Andersonedited')
      expect((await alice.get()).data()).toEqual({
        ...before,
        lastName: 'Andersonedited',
      })
    } finally {
      // e2e state is seeded once per run: put Alice back for later tests
      await alice.set(GUESTS['guest-alice'])
    }
  })
})

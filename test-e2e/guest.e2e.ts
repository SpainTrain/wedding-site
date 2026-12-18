import { expect, test } from './fixtures'
import { loginAsGuest } from './auth'
import { adminDb, EVENTS, GUESTS } from './seed'

test.describe('guest page (invitee who has finished the RSVP wizard)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsGuest(page, GUESTS['guest-alice'].email)
    await page.waitForURL('**/guest/guest-alice')
  })

  test('Overview tab', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
      'aria-selected',
      'true'
    )
    await expect(page.getByText('See you September 10!')).toBeVisible()
    await expect(
      page.getByRole('button', { name: /RSVP for Additional Events/ })
    ).toBeVisible()
  })

  test('Itinerary tab renders the Timeline with invited events', async ({
    page,
  }) => {
    await page.getByRole('tab', { name: 'Itinerary' }).click()
    for (const id of [
      'event-rehearsal',
      'event-ceremony',
      'event-brunch',
    ] as const) {
      await expect(
        page.getByText(EVENTS[id].name, { exact: true })
      ).toBeVisible()
    }
    await expect(
      page.getByText(EVENTS['event-ceremony'].dressCode)
    ).toBeVisible()
  })

  test('Itinerary RSVP persists to Firestore', async ({ page }) => {
    await page.getByRole('tab', { name: 'Itinerary' }).click()
    await expect(
      page.getByText(EVENTS['event-ceremony'].name, { exact: true })
    ).toBeVisible()

    // Alice's own Attend button on the first (rehearsal dinner) card
    await page.getByRole('button', { name: 'Attend' }).first().click()

    await expect
      .poll(async () => {
        const snap = await adminDb().doc('guests/guest-alice').get()
        return snap.get('eventsAttending') as string[]
      })
      .toEqual(['event-rehearsal'])
  })

  test('My Guests tab lists the party and their dinners', async ({ page }) => {
    await page.getByRole('tab', { name: 'My Guests' }).click()
    await expect(page.getByRole('heading', { name: 'Guests' })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Alice Anderson' })
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Bob Anderson' })
    ).toBeVisible()
    await expect(page.getByText('Select Dinner')).toHaveCount(2)
  })
})

test.describe('guest RSVP', () => {
  test('overall RSVP persists to Firestore', async ({ page }) => {
    await loginAsGuest(page, GUESTS['guest-dana'].email)
    await page.waitForURL('**/guest/guest-dana')

    await expect(
      page.getByText('Do you plan to attend the festivities?')
    ).toBeVisible()
    await page.getByRole('button', { name: 'Attending' }).click()

    // Verify straight from the database, not from the UI
    await expect
      .poll(async () => {
        const snap = await adminDb().doc('invitees/inv-brown').get()
        return snap.get('overallRsvp') as string
      })
      .toBe('Attending')
    // ...and the wizard moves on
    await expect(page.getByText('Add Guests').first()).toBeVisible()
  })
})

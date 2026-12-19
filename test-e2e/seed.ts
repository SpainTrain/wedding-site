/**
 * Seed data, shaped after functions/src/schemas.ts. The same constants drive
 * both the seeding (global-setup.ts) and the assertions, so a rename here
 * can't drift from what the specs expect.
 */
import { initializeApp, getApps } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

import {
  EventRecordData,
  GuestRecordData,
  InviteeRecordData,
} from '../functions/src/schemas'
import { AUTH_HOST, FIRESTORE_HOST, PROJECT_ID } from './constants'

export const getAdminApp = () =>
  getApps()[0] ?? initializeApp({ projectId: PROJECT_ID })
export const adminDb = () => getFirestore(getAdminApp())
export const adminAuth = () => getAuth(getAdminApp())

// -- Admin account (signs in through the Auth emulator's fake Google widget)
export const ADMIN_USER = {
  uid: 'e2e-admin',
  email: 'admin@example.test',
  displayName: 'Ada Admin',
  // Id the Auth emulator widget lists/matches for the google.com provider
  googleRawId: 'e2e-admin-google-id',
}

// -- Ordinary Google user without the admin claim
export const NON_ADMIN_USER = {
  uid: 'e2e-non-admin',
  email: 'nobody@example.test',
  displayName: 'Nora Nonadmin',
  googleRawId: 'e2e-non-admin-google-id',
}

// -- Events
// Wall-clock times in America/New_York (see timezoneId in the e2e config)
export const EVENTS = {
  'event-rehearsal': {
    name: 'Rehearsal Dinner',
    locationName: 'The Garden Pavilion',
    location: {
      street: '1 Garden Way',
      city: 'Wintergreen',
      state: 'VA',
      postal: '22967',
    },
    description: 'Dinner the night before',
    dressCode: 'Smart Casual',
    startDateTime: new Date('2022-09-09T22:00:00Z'), // 6pm EDT
    endDateTime: new Date('2022-09-10T01:00:00Z'),
    allGuestsInvited: false,
  },
  'event-ceremony': {
    name: 'Wedding Ceremony',
    locationName: 'The Mountain Chapel',
    location: {
      street: '2 Chapel Road',
      city: 'Wintergreen',
      state: 'VA',
      postal: '22967',
    },
    description: 'Vows on the mountain',
    dressCode: 'Cocktail',
    startDateTime: new Date('2022-09-10T20:00:00Z'), // 4pm EDT
    endDateTime: new Date('2022-09-10T21:00:00Z'),
    imageUrl: 'http://localhost:3322/favicon.ico',
    allGuestsInvited: false,
  },
  'event-brunch': {
    name: 'Farewell Brunch',
    locationName: 'The Lodge Terrace',
    location: {
      street: '3 Lodge Lane',
      city: 'Wintergreen',
      state: 'VA',
      postal: '22967',
    },
    description: 'Goodbyes over coffee',
    dressCode: 'Casual',
    startDateTime: new Date('2022-09-11T14:00:00Z'),
    endDateTime: new Date('2022-09-11T16:00:00Z'),
    allGuestsInvited: false,
  },
}

const address = (n: number) => ({
  street: `${n} Test Street`,
  city: 'Richmond',
  state: 'VA',
  postal: '23220',
})

// -- Invitees
export const INVITEES = {
  // Fully done: RSVP'd, guests added, dinner chosen, lodging booked
  'inv-anderson': {
    name: 'Alice Anderson',
    addressee: 'Alice & Bob Anderson',
    email: 'alice@example.test',
    mobile: '+15555550101',
    ...address(1),
    guestCount: 2,
    saveTheDateSent: true,
    invitationSent: true,
    overallRsvp: 'Attending',
    lodgingBooking: {
      lodgingChoice: 'Lodge Room',
      startDate: new Date('2022-09-09T04:00:00Z'),
      endDate: new Date('2022-09-11T04:00:00Z'),
    },
  },
  // Has not RSVP'd yet (the RSVP test mutates this one)
  'inv-brown': {
    name: 'Dana Brown',
    addressee: 'The Brown Family',
    email: 'dana@example.test',
    mobile: '+15555550102',
    ...address(2),
    // Room for one more guest, so admin's "Add Guest" action is enabled
    guestCount: 2,
    saveTheDateSent: false,
    invitationSent: false,
    overallRsvp: 'No Response',
  },
}

// -- Guests
export const GUESTS = {
  'guest-alice': {
    firstName: 'Alice',
    lastName: 'Anderson',
    email: 'alice@example.test',
    mobile: '+15555550101',
    inviteeId: 'inv-anderson',
    eventsInvited: ['event-rehearsal', 'event-ceremony', 'event-brunch'],
    eventsAttending: [],
    eventsRegretting: [],
    vaxRequirementDisposition: 'Accepted',
    dinnerChoice: 'Seafood',
  },
  'guest-bob': {
    firstName: 'Bob',
    lastName: 'Anderson',
    email: 'bob@example.test',
    mobile: '+15555550103',
    inviteeId: 'inv-anderson',
    eventsInvited: ['event-ceremony'],
    eventsAttending: [],
    eventsRegretting: [],
    vaxRequirementDisposition: 'Accepted',
    dinnerChoice: 'Vegetarian',
  },
  'guest-dana': {
    firstName: 'Dana',
    lastName: 'Brown',
    email: 'dana@example.test',
    mobile: '+15555550102',
    inviteeId: 'inv-brown',
    eventsInvited: ['event-ceremony'],
    eventsAttending: [],
    eventsRegretting: [],
    vaxRequirementDisposition: 'Accepted',
    dinnerChoice: 'Not Yet Selected',
  },
}

const COLLECTIONS = [
  ['events', EVENTS, EventRecordData],
  ['invitees', INVITEES, InviteeRecordData],
  ['guests', GUESTS, GuestRecordData],
] as const

/** Wipe and re-seed Firestore + Auth in the (already running) emulators */
export const seedAll = async () => {
  // Wipe, so a re-run against long-lived emulators starts from a known state
  await fetch(
    `http://${FIRESTORE_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' }
  )
  await fetch(
    `http://${AUTH_HOST}/emulator/v1/projects/${PROJECT_ID}/accounts`,
    { method: 'DELETE' }
  )

  const db = adminDb()
  for (const [collName, docs, schema] of COLLECTIONS) {
    for (const [id, data] of Object.entries(docs)) {
      // Fail loudly if the seed drifts from the app's own schema
      schema.parse(data)
      await db
        .collection(collName)
        .doc(id)
        .set(data as Record<string, unknown>)
    }
  }

  // Google-provider users with claims. importUsers (unlike createUser) can
  // attach a google.com provider, which is what makes the emulator's fake
  // Google widget offer these accounts and sign in as them.
  const auth = adminAuth()
  const result = await auth.importUsers(
    [
      { user: ADMIN_USER, claims: { admin: true } },
      { user: NON_ADMIN_USER, claims: {} },
    ].map(({ user, claims }) => ({
      uid: user.uid,
      email: user.email,
      emailVerified: true,
      displayName: user.displayName,
      customClaims: claims,
      providerData: [
        {
          providerId: 'google.com',
          uid: user.googleRawId,
          email: user.email,
          displayName: user.displayName,
        },
      ],
    }))
  )
  if (result.failureCount > 0) {
    throw new Error(`importUsers failed: ${JSON.stringify(result.errors)}`)
  }
}

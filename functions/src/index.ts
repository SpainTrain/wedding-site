import { onRequest, onCall } from 'firebase-functions/v2/https'
import { onSchedule } from 'firebase-functions/v2/scheduler'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import * as admin from 'firebase-admin'
import { backupFirestore } from './firestoreBackup'
import { ingestFromTypeform } from './ingestGuestFromTypeform'
import {
  getStreetViewStaticUrl,
  googleApiKey,
  googleSigningSecret,
} from './getStreetViewStaticUrl'
import { guestsCollName } from './collections'
import { handleCreateGuest } from './handleCreateGuest'

admin.initializeApp()

// 1st gen defaulted to us-central1; keep it explicit. The Firestore trigger
// MUST be in the same location as the Firestore database (see README).
const region = 'us-central1'

export const scheduleFirestoreExport = onSchedule(
  {
    schedule: 'every 4 hours',
    // 1st gen schedules defaulted to America/Los_Angeles (2nd gen: UTC).
    timeZone: 'America/Los_Angeles',
    region,
  },
  backupFirestore
)

export const ingestGuestFromTypeform = onRequest(
  { region, invoker: 'public' },
  ingestFromTypeform
)

export const getStreetViewStatic = onCall(
  {
    region,
    invoker: 'public',
    secrets: [googleApiKey, googleSigningSecret],
  },
  getStreetViewStaticUrl
)

export const onCreateGuest = onDocumentCreated(
  { document: `${guestsCollName}/{guestId}`, region },
  handleCreateGuest
)

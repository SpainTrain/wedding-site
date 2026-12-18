import { once } from 'lodash'
import type {
  FirestoreEvent,
  QueryDocumentSnapshot,
} from 'firebase-functions/v2/firestore'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { eventsCollName } from './collections'

const getDB = once(() => {
  try {
    initializeApp()
    return getFirestore()
  } catch {
    return getFirestore()
  }
})

// Eventarc delivers at least once, so this must stay idempotent: the update is
// an arrayUnion of event ids, which is a set-union (re-running is a no-op).
export const handleCreateGuest = async (
  event: FirestoreEvent<QueryDocumentSnapshot | undefined, { guestId: string }>
) => {
  const newGuestSnapshot = event.data
  if (!newGuestSnapshot) {
    console.warn('onCreateGuest received an event with no snapshot')
    return
  }
  const db = getDB()
  const eventsSnapshot = await db
    .collection(eventsCollName)
    .where('allGuestsInvited', '==', true)
    .get()
  const eventIds = eventsSnapshot.docs.map((doc) => doc.id)
  console.log(
    `Found ${eventIds.length} events that include all guests`,
    eventIds
  )

  console.log('Updating guest', newGuestSnapshot.id)
  await newGuestSnapshot.ref.update({
    eventsInvited: FieldValue.arrayUnion(...eventIds),
  })
}

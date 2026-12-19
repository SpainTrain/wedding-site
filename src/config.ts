import { once } from 'lodash'
import * as z from 'zod'
import { initializeApp, FirebaseOptions, getApp, getApps } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

const FirebaseConfig = z.object({
  apiKey: z.string(),
  authDomain: z.string(),
  projectId: z.string(),
  storageBucket: z.string(),
  messagingSenderId: z.string(),
  appId: z.string(),
  measurementId: z.string(),
})

const firebaseConfig: FirebaseOptions = FirebaseConfig.parse({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
})

// Functions and Storage are deliberately NOT initialized here: they live in
// src/functions.ts and src/firebaseStorage.ts so their SDKs stay out of the
// shared chunk. Both obtain the app via getFirebaseApp().
const initFirebase = once(() => {
  console.log('Initializing firebase')

  const app = initializeApp(firebaseConfig)
  const auth = getAuth(app)
  const db = getFirestore(app)

  if (process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATOR === 'true') {
    console.log('Attching firebase emulators')

    connectFirestoreEmulator(db, 'localhost', 8080)
    connectAuthEmulator(auth, 'http://localhost:9299')
  }
  return { app, auth, db }
})

/** The single shared FirebaseApp, initializing it (and auth/firestore) if needed. */
export const getFirebaseApp = () => {
  if (getApps().length > 0) {
    return getApp()
  }
  return initFirebase().app
}

export const getFirebase = () => {
  try {
    const app = getApp()
    const auth = getAuth(app)
    const db = getFirestore(app)
    return { auth, db }
  } catch {
    const { auth, db } = initFirebase()
    return { auth, db }
  }
}

export const isFirebaseEmulatorEnabled = () =>
  process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATOR === 'true'

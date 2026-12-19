import type { FirebaseStorage } from 'firebase/storage'
import { getFirebaseApp, isFirebaseEmulatorEnabled } from './config'

// firebase/storage is loaded on demand (dynamic import) so it is not part of
// any page's initial JS. Init and emulator connect run once per instance.
let storagePromise: Promise<FirebaseStorage> | undefined
export const getFirebaseStorage = (): Promise<FirebaseStorage> => {
  if (!storagePromise) {
    storagePromise = import('firebase/storage').then(
      ({ getStorage, connectStorageEmulator }) => {
        const storage = getStorage(getFirebaseApp())
        if (isFirebaseEmulatorEnabled()) {
          connectStorageEmulator(storage, 'localhost', 9199)
        }
        return storage
      }
    )
    // Allow a retry if the chunk failed to load.
    storagePromise.catch(() => {
      storagePromise = undefined
    })
  }
  return storagePromise
}

export const getEventsImagesRef = async () => {
  const [{ ref }, storage] = await Promise.all([
    import('firebase/storage'),
    getFirebaseStorage(),
  ])
  return ref(ref(ref(storage, 'public'), 'events'), 'images')
}

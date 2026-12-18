export const PROJECT_ID = 'demo-wedding-site'

// Must match the ports in firebase.json (and src/config.ts)
export const FIRESTORE_HOST = '127.0.0.1:8080'
export const AUTH_HOST = '127.0.0.1:9299'

// The Admin SDK and the emulator REST endpoints read these
process.env.FIRESTORE_EMULATOR_HOST ??= FIRESTORE_HOST
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= AUTH_HOST
process.env.GCLOUD_PROJECT ??= PROJECT_ID

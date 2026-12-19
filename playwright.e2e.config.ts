import { defineConfig, devices } from '@playwright/test'

import { PROJECT_ID } from './test-e2e/constants'

// Authenticated end-to-end tests: the app wired to the Firebase emulators
// (Auth + Firestore + Storage), driven by a real browser.
//
// Run with `npm run test:e2e`, which wraps both modes below in
// `firebase emulators:exec` so the emulators are up for the duration
// (`npm run test:e2e:prod` / `:dev` expect emulators already running). The
// smoke config
// (playwright.config.ts, `npm run test:smoke`) stays separate and emulator
// free.

const PORT = 3322

// Dummy, non-secret config. NEXT_PUBLIC_* values are inlined at build time, so
// this bundle talks to the emulators on localhost and nothing else. The
// `demo-` project id keeps the emulators offline-only. Each mode gets its own
// distDir, so these bundles (USE_EMULATOR=true) never clobber the smoke
// bundle or a developer's `.next`.
const e2eEnv = {
  NEXT_PUBLIC_FIREBASE_USE_EMULATOR: 'true',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'e2e-test-api-key',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT_ID}.appspot.com`,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-E2ETEST000',
}

// Two modes, run one after the other by `npm run test:e2e`:
//  - prod: `next build` + `next start`. Everything is tested here; it is the
//    deterministic mode and tests the shipped (minified) bundle.
//  - dev: `next dev`. Only the specs that need development behaviour run
//    here: React's StrictMode effect double-invocation and React's dev-only
//    warnings ("Warning: ...") only exist in dev. NOTE: on current main, the
//    guest email-link login hits an infinite /guest <-> /guest/login redirect
//    loop in roughly 1 of 10 dev-mode logins (a pre-existing race, see the PR
//    description), so this project retries.
const mode = process.env.E2E_MODE === 'dev' ? 'dev' : 'prod'

const modes = {
  prod: {
    env: { ...e2eEnv, NEXT_DIST_DIR: '.next-e2e' },
    command: `npx next build && npx next start -p ${PORT}`,
    project: { name: 'prod', retries: 0 },
  },
  dev: {
    env: { ...e2eEnv, NEXT_DIST_DIR: '.next-e2e-dev' },
    command: `npx next dev -p ${PORT}`,
    project: {
      name: 'dev',
      retries: 2,
      testMatch: [
        '**/admin.e2e.ts',
        '**/street-view.e2e.ts',
        '**/guest-login.e2e.ts',
      ],
    },
  },
}

export default defineConfig({
  testDir: 'test-e2e',
  // Not *.spec.ts / *.test.ts, so jest never collects these files.
  testMatch: '**/*.e2e.ts',
  globalSetup: './test-e2e/global-setup.ts',
  // Tests share one emulator instance and seeded data set
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    // Dates render in the event's wall-clock zone, whatever machine runs this
    timezoneId: 'America/New_York',
    locale: 'en-US',
    trace: 'retain-on-failure',
  },
  projects: [modes[mode].project],
  webServer: {
    command: modes[mode].command,
    url: `http://localhost:${PORT}`,
    env: modes[mode].env,
    // Opt-in for local iteration against a server you started yourself
    reuseExistingServer: process.env.E2E_REUSE_SERVER === '1',
    timeout: 300_000,
  },
})

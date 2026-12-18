import { defineConfig, devices } from '@playwright/test'

// Production-build smoke test: `next build` + `next start`, driven by a real
// browser. Run with `npm run test:smoke` (needs `npx playwright install
// chromium` once).

const PORT = 3311

// Dummy, non-secret config. process.env wins over any local .env* file in
// Next.js, so the smoke build can never target a real Firebase project; the
// spec also aborts every non-localhost request.
const smokeEnv = {
  NEXT_DIST_DIR: '.next-smoke',
  NEXT_PUBLIC_FIREBASE_USE_EMULATOR: 'false',
  NEXT_PUBLIC_FIREBASE_API_KEY: 'smoke-test-api-key',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-wedding-site.firebaseapp.com',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-wedding-site',
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'demo-wedding-site.appspot.com',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:000000000000:web:0000000000000000000000',
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: 'G-SMOKETEST0',
}

export default defineConfig({
  testDir: 'test-smoke',
  // Not *.spec.ts / *.test.ts, so jest never collects these files.
  testMatch: '**/*.smoke.ts',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [{ name: 'chromium' }],
  webServer: {
    command: `npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: smokeEnv,
    reuseExistingServer: false,
    timeout: 300_000,
  },
})

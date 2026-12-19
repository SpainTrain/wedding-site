/**
 * Shared test fixtures:
 *  - hermetic networking (abort everything that isn't localhost/127.0.0.1;
 *    the emulators are local)
 *  - every test fails on an uncaught `pageerror`
 *  - every test fails on any `console.error` (React warnings such as
 *    "Warning: ...", hydration mismatches, failed auth calls, ...) that is not
 *    in the explicit allowlist below
 */
import { expect, test as base } from '@playwright/test'

import { GAPI_STUB } from './offline-shims'

const isLocal = (url: string) =>
  ['localhost', '127.0.0.1'].includes(new URL(url).hostname)

/**
 * Console errors that exist on main today and are tolerated, each with the
 * reason. Anything matching here is still listed in the test's
 * `console-errors.txt` attachment but doesn't fail the test. Adding to this
 * list should be a conscious, reviewed decision, so later framework upgrade
 * stages can't introduce new warnings silently.
 */
export const KNOWN_CONSOLE_ERRORS: ReadonlyArray<{
  pattern: RegExp
  why: string
}> = [
  {
    // Pre-existing on main since the MIT DataGrid swap (#78), dev build only
    // (React strips warnings in production). The admin page's server-rendered
    // HTML carries DataGrid's emotion CSS-variable block, which the client
    // renders differently, so React reports a hydration text mismatch.
    pattern:
      /^Warning: Text content did not match\. Server: "%s" Client: "%s"%s \.MuiDataGridVariables/,
    why: 'DataGrid CSS-variable <style> differs between SSR and client (admin pages)',
  },
  {
    // Pre-existing on main (same admin pages, dev build only): emotion's
    // SSR-safety lint on a DataGrid / MUI style using :first-child.
    pattern: /^The pseudo class ":first-child" is potentially unsafe/,
    why: 'emotion warns about :first-child in server-rendered admin styles',
  },
  {
    // Pre-existing on main. The guest login page and /guest redirect to each
    // other while auth state settles (see the PR description); when one
    // client-side navigation supersedes another, Next logs this. Harmless on
    // its own.
    pattern: /^Error: Abort fetching component for route:/,
    why: 'Next router: a navigation superseded by a newer one during login',
  },
]

// Aborted third-party requests (fonts, FullStory, ...) and the Functions
// emulator being off show up as console errors; they're expected here
const NETWORK_NOISE = /^Failed to load resource:/

/** First line only, de-duplicated with a count: keeps failure output readable */
const summarize = (messages: string[]) => {
  const counts = new Map<string, number>()
  for (const m of messages) {
    const key = m.split('\n')[0].slice(0, 300)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Array.from(counts).map(([text, n]) =>
    n > 1 ? `${text}  (x${n})` : text
  )
}

/**
 * KNOWN PRE-EXISTING BUG (reported, not fixed here: no src/ changes).
 * src/functions.ts `useGetStreetViewStaticUrl` runs `void load()` with no
 * catch. When the `getStreetViewStatic` callable fails (these tests run
 * without the Functions emulator, so the call is refused), the rejection is
 * unhandled and surfaces as a `pageerror` of FirebaseError("internal").
 * Tolerated *only* if the failing callable request was actually observed in
 * the same test; any other page error still fails the test.
 */
const STREET_VIEW_FN = '/getStreetViewStatic'
const isStreetViewRejection = (err: Error) =>
  err.name === 'FirebaseError' && err.message === 'internal'

type Collected = {
  pageErrors: Error[]
  consoleErrors: string[]
  streetViewCallFailed: boolean
}

export const test = base.extend<{ guard: Collected }>({
  guard: [
    async ({ context, page }, use, testInfo) => {
      const collected: Collected = {
        pageErrors: [],
        consoleErrors: [],
        streetViewCallFailed: false,
      }

      // context-level, so popups (the Auth emulator's Google widget) count
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url())
        if (isLocal(url.href)) return route.continue()
        // The only two third-party assets the emulator's Google popup needs
        // (see offline-shims.ts); everything else is aborted.
        if (url.host === 'apis.google.com' && url.pathname === '/js/api.js') {
          return route.fulfill({
            contentType: 'text/javascript',
            body: GAPI_STUB,
          })
        }
        if (url.host === 'unpkg.com') {
          return route.fulfill({ contentType: 'text/javascript', body: '' })
        }
        return route.abort()
      })

      // Functions emulator is not started. Mock the one callable the UI uses
      // (Street View image URL) with a local image: in `next dev`, the
      // callable's unhandled rejection (see STREET_VIEW_FN note) pops up
      // Next's error overlay, which then intercepts every click. The failure
      // path has its own test (street-view.e2e.ts) that doesn't click.
      await context.route(`**${STREET_VIEW_FN}`, async (route) => {
        const requested = await route
          .request()
          .headerValue('access-control-request-headers')
        const headers = {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': requested ?? '*',
        }
        if (route.request().method() === 'OPTIONS') {
          return route.fulfill({ status: 204, headers })
        }
        return route.fulfill({
          status: 200,
          headers,
          contentType: 'application/json',
          body: JSON.stringify({
            result: { url: 'http://localhost:3322/favicon.ico' },
          }),
        })
      })

      const watch = (p: typeof page) => {
        p.on('pageerror', (err) => collected.pageErrors.push(err))
        p.on('requestfailed', (r) => {
          if (r.url().includes(STREET_VIEW_FN))
            collected.streetViewCallFailed = true
        })
        p.on('console', (msg) => {
          if (msg.type() === 'error') collected.consoleErrors.push(msg.text())
        })
      }
      watch(page)
      context.on('page', watch)

      await use(collected)

      // Always attach, so a later stage can diff what the console said
      await testInfo.attach('console-errors.txt', {
        body:
          summarize(
            collected.consoleErrors.filter((t) => !NETWORK_NOISE.test(t))
          ).join('\n') || '(none)',
        contentType: 'text/plain',
      })

      const unexpectedConsoleErrors = collected.consoleErrors.filter(
        (text) =>
          !NETWORK_NOISE.test(text) &&
          !KNOWN_CONSOLE_ERRORS.some(({ pattern }) => pattern.test(text))
      )
      const unexpectedPageErrors = collected.pageErrors.filter(
        (err) => !(collected.streetViewCallFailed && isStreetViewRejection(err))
      )
      expect(
        unexpectedPageErrors.map((e) => `${e.name}: ${e.message}\n${e.stack}`),
        'uncaught page errors'
      ).toEqual([])
      expect(
        summarize(unexpectedConsoleErrors),
        'React warnings in console.error'
      ).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

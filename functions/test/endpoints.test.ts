import * as path from 'path'
import { execFileSync } from 'child_process'

// Loads the compiled entrypoint (package.json "main") in a real Node process
// (jest's CJS runtime cannot load firebase-admin's ESM-only deps) and asserts
// what the Firebase CLI will discover: the 2nd gen trigger shapes. `npm test`
// runs `npm run build` first via the pretest script.
const script = `
const fns = require(${JSON.stringify(path.join(__dirname, '..', 'lib', 'index.js'))})
const out = {}
for (const k of Object.keys(fns)) out[k] = fns[k].__endpoint
process.stdout.write(JSON.stringify(out))
`
const fns = JSON.parse(
  execFileSync(process.execPath, ['-e', script], {
    env: { ...process.env, GCLOUD_PROJECT: 'demo-wedding-site' },
    encoding: 'utf8',
  })
)

const ep = (name: string) => fns[name]

describe('compiled lib/index.js exports (2nd gen endpoints)', () => {
  it('exports exactly the four expected function names', () => {
    expect(Object.keys(fns).sort()).toEqual([
      'getStreetViewStatic',
      'ingestGuestFromTypeform',
      'onCreateGuest',
      'scheduleFirestoreExport',
    ])
  })

  it('all are platform gcfv2 in us-central1', () => {
    for (const name of Object.keys(fns)) {
      expect(ep(name).platform).toBe('gcfv2')
      expect(ep(name).region).toEqual(['us-central1'])
    }
  })

  it('ingestGuestFromTypeform is a public https trigger', () => {
    expect(ep('ingestGuestFromTypeform').httpsTrigger).toEqual({
      invoker: ['public'],
    })
    expect(ep('ingestGuestFromTypeform').callableTrigger).toBeUndefined()
  })

  it('getStreetViewStatic is a public callable bound to both secrets', () => {
    const e = ep('getStreetViewStatic')
    expect(e.callableTrigger).toBeDefined()
    expect(e.httpsTrigger).toBeUndefined()
    expect(
      e.secretEnvironmentVariables.map((s: { key: string }) => s.key).sort()
    ).toEqual(['GOOGLE_API_KEY', 'GOOGLE_SIGNING_SECRET'])
  })

  it('onCreateGuest is a document.v1.created eventTrigger on guests/{guestId}', () => {
    const t = ep('onCreateGuest').eventTrigger
    expect(t.eventType).toBe('google.cloud.firestore.document.v1.created')
    expect(t.eventFilterPathPatterns.document).toBe('guests/{guestId}')
    expect(t.eventFilters.database).toBe('(default)')
    expect(t.eventFilters.namespace).toBe('(default)')
    expect(t.retry).toBe(false)
  })

  it('scheduleFirestoreExport is a scheduleTrigger: every 4 hours, America/Los_Angeles', () => {
    expect(ep('scheduleFirestoreExport').scheduleTrigger).toMatchObject({
      schedule: 'every 4 hours',
      timeZone: 'America/Los_Angeles',
    })
  })
})

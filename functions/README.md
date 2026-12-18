# Cloud Functions (2nd gen, Node 24)

| Export                    | Type                         | Trigger                                  |
| ------------------------- | ---------------------------- | ---------------------------------------- |
| `scheduleFirestoreExport` | `onSchedule`                 | `every 4 hours`, `America/Los_Angeles`   |
| `ingestGuestFromTypeform` | `onRequest` (public invoker) | Typeform webhook (JSON POST)             |
| `getStreetViewStatic`     | `onCall` (public invoker)    | Frontend `httpsCallable('getStreetViewStatic')`; secrets `GOOGLE_API_KEY`, `GOOGLE_SIGNING_SECRET` |
| `onCreateGuest`           | `onDocumentCreated`          | `guests/{guestId}`                       |

All are in `us-central1`, runtime `nodejs24` (`engines.node`).

Dev: `npm ci && npm run build && npm run lint && npm test` (Node 24).
`npm test` builds first; `test/endpoints.test.ts` loads `lib/index.js` and
asserts each export's `__endpoint` (platform `gcfv2`, trigger shape, region, secrets).

## Firebase CLI requirement

Use **firebase-tools >= 14.26.0** (first release with the `nodejs24` runtime
and a Functions emulator that loads firebase-functions 7). Use
`npx -y firebase-tools@latest ...` (verified with 16.0.1).

The repo's root dependency `firebase-tools@11.3.0` **cannot** deploy or
emulate these functions: it only accepts `engines.node` of 10/12/14/16
("package.json in functions directory has an engines field which is
unsupported"), and has no 2nd gen/Eventarc knowledge of firebase-functions 7.
That is also true of the Node 22 setup from #45. Do not use `npx firebase` from
the repo root for functions deploys until the root dependency is bumped.

## 1st gen to 2nd gen: no in-place upgrade

Deploying a 2nd gen function with the same name as an existing 1st gen one
fails with "Upgrading from GCFv1 to GCFv2 is not yet supported. Please delete
your old function...". Google's documented path is: rename and run both, move
clients, delete the old one (https://firebase.google.com/docs/functions/2nd-gen-upgrade).
This repo keeps the exported names (the frontend and Typeform depend on them),
so the runbook below is **delete the 1st gen function, then deploy it as 2nd
gen**, one function at a time. Each function has a short gap (see table).

## One-time prerequisites (project `mike-and-holly`; do NOT run from CI)

```sh
PROJECT=mike-and-holly

# 1. Firestore location. Eventarc Firestore triggers must be in the same
#    location as the database. us-central1 is valid for `nam5` and `nam7`
#    (multi-region) and for a `us-central1` database. For anything else,
#    change `region` for onCreateGuest in src/index.ts before deploying.
gcloud firestore databases describe --project $PROJECT --format='value(locationId)'

# 2. APIs
gcloud services enable --project $PROJECT \
  cloudfunctions.googleapis.com run.googleapis.com eventarc.googleapis.com \
  pubsub.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com \
  cloudscheduler.googleapis.com secretmanager.googleapis.com

# 3. Secrets exist in Secret Manager (used by getStreetViewStatic)
npx -y firebase-tools@latest functions:secrets:get GOOGLE_API_KEY --project $PROJECT
npx -y firebase-tools@latest functions:secrets:get GOOGLE_SIGNING_SECRET --project $PROJECT
#   (create with: functions:secrets:set NAME --project $PROJECT)

# 4. Param value for the backup bucket: put it in functions/.env.$PROJECT
echo 'FIRESTORE_BACKUP_BUCKET_NAME=gs://<bucket>/<prefix>' > functions/.env.$PROJECT
```

IAM notes:

- 2nd gen functions run as the **Compute Engine default service account**
  (`<project-number>-compute@developer.gserviceaccount.com`), not the App Engine
  one that 1st gen used. The backup needs `roles/datastore.importExportAdmin`
  and write access on the bucket; grant them to the SA the old function used, or
  set `serviceAccount` on the function. Secret access is granted by the CLI at deploy.
- Public invocation: `onRequest` and `onCall` set `invoker: 'public'`; the CLI
  grants `allUsers` the Cloud Run Invoker role (`roles/run.invoker`) on the
  service. If an org policy (domain restricted sharing) blocks `allUsers`,
  the webhook and callable will 403; check with
  `gcloud run services get-iam-policy ingestguestfromtypeform --region us-central1 --project $PROJECT`.
- First Eventarc deploy in a project can fail on service-agent permission
  propagation; wait a few minutes and re-run the deploy.

## Runbook (one function at a time; confirm each before the next)

```sh
cd functions && npm ci && npm run build && cd ..
FB="npx -y firebase-tools@latest"
R=us-central1
```

| # | Function | Commands | Expected gap | Continuity |
| - | -------- | -------- | ------------ | ---------- |
| 1 | `getStreetViewStatic` | `$FB functions:delete getStreetViewStatic --region $R --force --project $PROJECT` then `$FB deploy --only functions:getStreetViewStatic --project $PROJECT` | ~2-5 min of failing calls (street view image fails to load) | Same name; the web SDK `httpsCallable` resolves by name/region, no frontend change. Verify in the browser after deploy. |
| 2 | `ingestGuestFromTypeform` | `$FB functions:delete ingestGuestFromTypeform --region $R --force --project $PROJECT` then `$FB deploy --only functions:ingestGuestFromTypeform --project $PROJECT` | ~2-5 min; Typeform retries failed webhooks, but do this when no submissions are expected | URL stays `https://us-central1-mike-and-holly.cloudfunctions.net/ingestGuestFromTypeform` per Firebase docs for the default URL. **Verify** with `$FB functions:list --project $PROJECT` (shows the URL); if it differs (a `run.app` URL), update the Typeform webhook. |
| 3 | `onCreateGuest` | `$FB functions:delete onCreateGuest --region $R --force --project $PROJECT` then `$FB deploy --only functions:onCreateGuest --project $PROJECT` | ~2-5 min; guests created during the gap do NOT get `eventsInvited` populated (no replay) | No URL. Handler is idempotent (`arrayUnion`), so to backfill a missed guest re-run the logic or touch via an admin script; at-least-once redelivery is safe. Do it while no Typeform submissions occur. |
| 4 | `scheduleFirestoreExport` | `$FB functions:delete scheduleFirestoreExport --region $R --force --project $PROJECT` then `$FB deploy --only functions:scheduleFirestoreExport --project $PROJECT` | At most one skipped 4-hourly export | Same schedule and `America/Los_Angeles` (the 1st gen default; 2nd gen would default to UTC). Delete also removes the old scheduler job/topic; verify with `gcloud scheduler jobs list --project $PROJECT`, and run it once: `gcloud scheduler jobs run <job> --location $R`. |

(For the delete of a 1st gen schedule function the CLI may prompt about the
scheduler job and Pub/Sub topic; `--force` accepts.)

Smoke test after each deploy: logs via `$FB functions:log --only <name>`; for
the webhook POST a Typeform-shaped payload from `test/fixtures/typeform.ts`
to the URL in a non-production project first if possible.

Optional zero-gap variant for the two direct-invocation functions (Google's
documented path): export the 2nd gen function under a new name (e.g.
`getStreetViewStaticV2`), deploy, move the client or Typeform to it, then delete
the 1st gen function and remove the old export. This changes the callable name /
webhook URL, which is why it is not the default here.

## Rollback

2nd gen and 1st gen cannot share a name either, so rollback is also delete then
redeploy: `$FB functions:delete <name> --region us-central1 --force`, then
check out the commit before this migration (1st gen via `firebase-functions/v1`,
Node 22) and `$FB deploy --only functions:<name>`. A CLI >= 14.26.0 still
deploys that commit. Keep the Typeform webhook URL in a note beforehand.

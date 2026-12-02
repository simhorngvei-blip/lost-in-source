# Lost In online deployment

## Current release — 1 December 2026

Website: **https://fir-hybrid-ai-bcbdd.web.app** on Firebase Spark Hosting. Authentication, Firestore and App Check are configured. The photo-led web redesign has passed live sign-in, trip access, itinerary publication, protected media retrieval and offline saved-itinerary reload checks. [Web verification report](design/QA_REPORT.md).

The existing Render Free API at https://lost-in-api.onrender.com runs backend commit `8a5cb11abfd9fdc1395d84d74eae42109778be0e`, deploy `dep-dc6o9pec6qcc73cs7c8g`. This visual overhaul does not change the server. Supabase project `ntrbjjtzheamjubymhet` uses the private `lost-in-private` bucket. No paid service or billing change is part of this release.

The dated provisioning notes below are retained as historical setup reference. Their statements about unverified sign-in and media transfers are superseded by the checks above. Existing services must not be recreated just because a setup command remains in these notes.

## Provisioning record — 30 November 2026

Updated 30 November 2026. The private repository is https://github.com/simhorngvei-blip/lost-in. Render Free service `lost-in-api` is live in the confirmed ProofDesk workspace, in Singapore, at https://lost-in-api.onrender.com. Deploy `dep-dc6n5u97lnhs73flsucg` runs commit `fbda6ed3482fad131a8bc1a54b464faa60fd0ea2`. Public `/healthz` returns 200; anonymous callable/media requests and an invalid bearer token return 401. Firebase credentials load from the uploaded Secret File, and startup verifies access to the private Supabase bucket. Signed-in operations, storage transfers and device acceptance remain unverified. Use the existing Firebase project on Spark, Render Free for the trusted API, and a separate Supabase Free project for private media. Do not enable billing or select a paid plan.

Storage provisioning update: the user selected the Free organization. Project `ntrbjjtzheamjubymhet` (Lost In) is in Singapore, quoted at $0/month. Its `lost-in-private` bucket is created with the restrictions below; provisioning SQL confirmed privacy, RLS enabled and zero Storage policies. The user configured a server key privately in Render; live startup now authenticates and verifies the bucket is private. Upload/download operations remain unverified. See [provisioning record](../supabase-provisioning-2026-11-30.json). Steps 2–3 below are completed configuration, retained as a reference.

Firebase deployment update: restrictive Firestore Rules and required indexes have now been deployed. Live Rules match the local file, and an unauthenticated synthetic-trip read is denied. Eleven access-rule tests passed before deployment. Seven composite indexes and 12 field overrides are present; all seven composite indexes were subsequently verified READY. Do not redeploy just because the reference command below remains in this guide. See [deployment evidence](../firestore-deployment-2026-11-30.json).

## Accounts and repository

1. GitHub and direct Render MCP are connected. The private `simhorngvei-blip/lost-in` repository contains this app directory on `main`. Source commit `8e93fe03ca786db28563908c6869d5f792fe4b2f` was verified on the remote. Credentials and local configuration remain ignored. Service dashboard: https://dashboard.render.com/web/srv-dc6joolg1s2s73cqd9c0 .
2. Completed: the user selected the Free Supabase organization and the Lost In project was created in Singapore (`ap-southeast-1`) at a quoted zero monthly cost. The unrelated project is untouched.
3. Create a **private** Storage bucket named `lost-in-private`. Set its object limit to 8 MiB and allowed MIME types to `image/jpeg`, `image/png`, `image/webp`, `application/pdf`. Incoming files keep their reserved MIME type in inaccessible quarantine; processed images are JPEG. Add no anonymous or authenticated-client object policies. The server is the only storage client. Verify private status and denied anonymous access before use.

## Server configuration

The service was created directly through Render MCP; the checked-in Blueprint remains a reference and is not automatically synced. Direct creation does not expose an HTTP health-check setting: set `/healthz` in the service Settings before live acceptance.

The Blueprint contains one Free Node web service in Singapore, no disk/database/cron service and disabled automatic deploys/previews. Its build installs development dependencies explicitly for TypeScript compilation. Its start command runs the ordinary HTTP entry point, not the Cloud Functions exports.

Configure these values privately in Render's environment editor; do not paste them into chat, Android, source or the Blueprint:

| Variable | Value |
| --- | --- |
| `FIREBASE_PROJECT_ID` | `fir-hybrid-ai-bcbdd` (already in Blueprint) |
| `FIREBASE_ADMIN_CREDENTIALS` | JSON credentials of a dedicated service account in this Firebase project |
| `FIREBASE_ADMIN_CREDENTIALS_FILE` | Alternative to inline JSON: explicit path to the uploaded Render Secret File, e.g. `/etc/secrets/FIREBASE_ADMIN_CREDENTIALS` |
| `SUPABASE_URL` | The new project's HTTPS API origin |
| `SUPABASE_SERVER_KEY` | New project's server secret key or legacy service-role key |
| `SUPABASE_BUCKET` | `lost-in-private` |

The user uploaded Firebase JSON as a Render Secret File named `FIREBASE_ADMIN_CREDENTIALS`. Set `FIREBASE_ADMIN_CREDENTIALS_FILE=/etc/secrets/FIREBASE_ADMIN_CREDENTIALS` to use it. When configured, the explicit file takes precedence over inline JSON and an unreadable file fails startup; there is no silent fallback or directory scanning. Logs show only code-defined startup stages, never credential values, file paths or raw SDK errors. The checked-in Blueprint still offers inline JSON for fresh setups; this live service is managed directly through MCP.

Grant the Firebase service account only the permissions needed for Firestore data access, Auth token revocation checks/account deletion, App Check verification and FCM sending. Review IAM and test these operations; do not grant Owner/Editor. The current implementation needs a service-account credential on the external host; its live permissions remain unverified. Supabase privileged keys bypass Storage RLS, so keep them only in the host secret store. The server refuses a public bucket, browser key, mismatched Firebase project or emulator flags.

`PORT` comes from Render. `PLACES_API_KEY` is optional and intentionally absent: discovery returns `unavailable` until a separately authorised provider/key is configured. This deployment does not enable paid Maps/Places. All AI remains through Firebase AI Logic in Android.

Verify Firebase Email/Password Auth, App Check registration and restrictive Firestore Rules/indexes. Deploy only Firestore Rules and indexes for this hosting path; do not deploy Functions, Firebase Storage, Scheduler or Eventarc. A command targeting those two resources is `firebase deploy --project fir-hybrid-ai-bcbdd --only firestore:rules,firestore:indexes`, after reviewing the live Rules and expected changes.

## Android configuration

After the service is healthy, set the ignored `local.properties` entry:

```properties
BACKEND_BASE_URL=https://YOUR-SERVICE.onrender.com
```

Use an HTTPS origin without a path/query. Rebuild the APK. Trusted callables use this origin with a 120-second timeout for a possible cold start. Auth, Firestore and AI Logic keep their existing Firebase configuration. An empty URL retains the original `asia-southeast1` Functions target; it does not automatically find the new server. The new feature screens still need Android integration.

## Live acceptance required

Check `/healthz`, then use two real accounts with valid App Check: create/join a trip, send/read chat, publish/download an itinerary, upload/read a photo, upload proof as sender/read as payer, deny an unrelated member proof access, revoke membership and confirm downloads fail. Check anonymous bucket reads and raw incoming object access are denied. Test restart recovery, cleanup after expiry, real FCM delivery, quota errors and account deletion. Finally verify OnePlus local generation in airplane mode and review device network traces before any private-data-egress claim.

The Free host sleeps after 15 idle minutes and can take about a minute to wake. Maintenance runs only while the API is awake: no punctual notification, expiry deletion or account deletion guarantee. Access checks enforce expiry/revocation independently of cleanup. No keep-alive workaround is installed. Persistent bytes reside in Supabase, never the host filesystem. Free quotas may suspend service; monitor usage before a judge session.

## Verification and sources

`npm test` passed 68 tests locally; `:androidApp:assembleDebug :core:test` succeeded on 30 November. Provider storage tests use the real Supabase SDK against a local HTTP fixture; they do not prove live provider integration. The Blueprint is checked against Render's public JSON Schema, which does not establish workspace availability or successful deployment. See [readiness report](../backend-online-readiness-2026-11-30.md).

[Render Blueprint specification](https://render.com/docs/blueprint-spec), [Free limits](https://render.com/docs/free), [Supabase plans](https://supabase.com/pricing), [private Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

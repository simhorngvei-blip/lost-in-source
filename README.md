# Lost In

A shared travel journal for friends: plans, chat, photos, maps, expenses and a private travel folder. The website is at **https://fir-hybrid-ai-bcbdd.web.app**.

Original code is released under the [MIT licence](LICENSE). Photographs, fonts, datasets and dependencies retain their own licences; read [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [photo credits](web/public/PHOTO_CREDITS.md) before reusing assets. The public source snapshot starts with fresh Git history and excludes live Firebase configuration, server secrets, runtime data and operator-only tools.

## What is implemented

- React/TypeScript website and Kotlin/Compose Android client with Firebase email/password accounts and shared trips.
- Invitations, membership and ownership, selected-chat planning with per-author consent, reviewed/versioned itineraries and downloaded plans.
- Processed group photos, reactions, readiness, exact item claims, bill finalisation, private repayment evidence and payer confirmation.
- Optional generic notifications, optional expiring group locations, and free OpenStreetMap/Wikipedia discovery with attribution.
- Account-scoped local document storage. Android uses Keystore encryption and Room; the browser uses encrypted IndexedDB files. Private AI uses an explicitly on-device-only policy with no cloud fallback.
- Trusted TypeScript backend, restrictive Firestore Rules, private media processing, retry IDs, revocation and bounded maintenance.

The free deployment uses Firebase Spark for Auth/Firestore/AI Logic, Render Free for the API and a Supabase Free private bucket. See [ONLINE_DEPLOYMENT.md](ONLINE_DEPLOYMENT.md) and [BACKEND_API.md](BACKEND_API.md). Dated setup sections in those documents preserve earlier evidence; use the current checkpoint first.

## Run and check locally

Use Node **24.12+**, JDK **21**, Android SDK **36** and the checked-in lockfiles. Backend emulator tests use only `demo-tripproof` and synthetic fixtures. Run emulator suites sequentially because they share ports.

```sh
npm ci
npm test
npm --prefix web ci
npm --prefix web test
npm --prefix web run dev
```

For Android, open the project in Android Studio or run:

```sh
./gradlew :androidApp:assembleDebug :androidApp:lintDebug :core:test
```

The debug APK is `androidApp/build/outputs/apk/debug/androidApp-debug.apk`. It is a development build, not a signed store release. The app also builds without Firebase configuration: open the clearly labelled local sample, edit/download an itinerary and use the local calculator/private folder.

Production website builds run `npm --prefix web run build`. The finalizer validates the selected Firebase project, App Check and HTTPS API origin and prepares the offline application shell. Missing or demo configuration deliberately fails production packaging.

## Configure your own project

1. Copy `web/public/firebase-config.example.json` and `web/public/app-config.example.json` to their corresponding names without `.example`. Set your own Firebase public client settings, web App Check site key and HTTPS backend origin. Set `.firebaserc` to your own project. Those live configuration files are Git-ignored. Emulator integration is documented in `scripts/web-e2e-host.ts`.
2. Register Android package `com.tripproof.app`, place your own `google-services.json` in `androidApp/`, and set `BACKEND_BASE_URL=https://your-api-host.example` in Git-ignored `local.properties`. Register your development App Check debug token privately. Release builds use Play Integrity.
3. Enable Email/Password Auth, configure App Check and AI Logic, and deploy the restrictive Firestore Rules/indexes to your project. Do not use open test-mode Rules.
4. Follow the free-host guide for the server credential secret, Supabase private bucket and maintenance behavior. Server credentials and privileged storage keys belong only in the host secret store. Client configuration cannot replace them.
5. Browser push may use a project Web Push public VAPID key in app configuration. Enable notifications explicitly on each device. Google Maps/Places keys are optional and require separately authorised provider/billing configuration; the current free discovery does not require them.

Do not run deployment commands copied from historical notes against the original Lost In project when setting up a fork.

## Verification and limits

The current release record is [RELEASE_STATUS.md](RELEASE_STATUS.md). Automated checks cover backend policies/operations, transport, packaging, Android core logic and web behavior. Live/browser/device acceptance is recorded separately from local tests.

- The website uses a downloadable English extractive QA model (about 90 MB) and local English OCR (about 8 MB), without requiring Chrome built-in AI. In Essentials, prepare Private AI, select a document, then ask a specific question. Money offers receipt OCR with mandatory item review. `npm --prefix web run build` prepares checksum-pinned public model/runtime assets; the browser downloads them only on first use. Native local model availability depends on compatible hardware, SDK support and model downloads. OnePlus 13 offline inference, receipt reading and a real network/privacy audit remain device acceptance tasks. Emulator checks do not establish local model capability or zero data egress.
- Cloud planning requires reviewed context and author consent and remains subject to provider availability and quotas. AI answers are not document, immigration or payment verification.
- Render Free sleeps while idle. Maintenance runs while the API is awake; notification delivery and physical deletion are not punctual guarantees. Access checks independently enforce expiry and revocation. Downloaded copies cannot be remotely recalled.
- Android private PDF extraction is bounded to three pages/10,000 characters on API 35+. Browser PDF extraction is bounded to five pages/16,000 characters. Scanned documents require local OCR/model support or manual text.
- Local data is scoped by account. Older unscoped Android preview databases/vault files are retained on disk but are not automatically attributed to a newly signed-in account; reimport documents and redownload plans under the correct account.
- Native group screens are functional Material 3 forms. Final phone layout, foreground location behavior, local AI and actual notification delivery need device acceptance. Paid Google Places is not enabled.

The checked-in CI runs backend and web checks without deploying. Live Android acceptance is explicitly opt-in and must use a clean test emulator and synthetic accounts. Never run it against a traveller's signed-in device.

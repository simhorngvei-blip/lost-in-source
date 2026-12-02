# Release verification — 2 December 2026

The website is live at https://fir-hybrid-ai-bcbdd.web.app. The trusted API remains https://lost-in-api.onrender.com on Render Free; this client release does not change the server deployment or enable billing.

## Implemented and checked

- Native group screens now connect trips, invitations/membership, readiness, photos/reactions, reviewed consented planning, receipt review/bills/claims/proofs, generic push, expiring foreground location sharing, discovery and account deletion. Trip details, receipt items and photo metadata can be edited. Local vault/download storage is scoped per account.
- Web push is opt-in, generic and persistently deduplicated across service worker restarts. Sign-out unregisters the device before ending the session. Account deletion is accessible from the trip library, including accounts with no active trips.
- MIT licence for original code; separate third-party notices and photo credits. Unlicensed legacy destination photos and the seasonal component implementation were replaced before the source snapshot. Live configuration, server credentials and Git history are excluded from the public snapshot.
- Backend: fresh full run passed 81 checks (22 unit/adapter/startup/packaging, 49 service/Rules, 3 callable transport, 7 portable host). Type checking and backend compilation passed.
- Website: 31 tests passed, TypeScript and production build passed. Production dependency audit found zero known vulnerabilities. PDF.js was updated to 6.2.108 and the gRPC override to 1.14.5.
- Android: debug APK, test APK, lint and core checks passed. Core contains 21 passing tests. Lint reports zero errors with existing/style warnings. Native local storage/tamper tests (2) and preview UI test (1) passed on the dedicated emulator.
- Live deployed browser: fresh synthetic account/trip, reviewed itinerary publication, encrypted document import and PDF text extraction, downloaded itinerary and private folder after an offline hard reload, mobile layout without horizontal overflow, and real cloud planning through generation, organiser review, saved draft and version-2 publication. Closing the test trip revokes shared access without a false connection warning. Account deletion from the library signed out and left zero private document records and zero encryption keys in IndexedDB. The planner uses Gemini 3.5 Flash-Lite with one free-model fallback for transient failures. Fresh cloud generation returned HTTP 200 after resetting test network overrides; earlier 500 responses in that browser session are not treated as evidence of a production outage.

- Native live acceptance passed on the dedicated emulator in 76 seconds: three synthetic accounts, real Auth and App Check, invitation/chat/readiness, processed photo upload and protected download, published itinerary, exact bill claims/finalisation, repayment upload/confirmation, denial of another member's proof access, revoked member media denial, trip closure and account deletion. Test accounts were queued for normal cleanup. This supersedes the earlier harness invitation-rate-limit failure.

The reviewed MIT source is public at https://github.com/simhorngvei-blip/lost-in-source. Initial code snapshot: `9bf6d674f9746fda197e43af5e2c62a8d8a28755`. Both GitHub web and backend CI passed for that code snapshot: https://github.com/simhorngvei-blip/lost-in-source/actions/runs/46816985970 . The existing private repository and production backend source remain unchanged.

## Website AI readiness follow-up

- The deployed website now includes an English extractive question-answering model running in a Web Worker through Transformers.js and WASM. It no longer requires Chrome built-in AI. First use downloads approximately 90 MB of public model/runtime assets. Questions and chosen private text remain on the device. Answers quote the source; missing/low-confidence or unsupported outputs abstain.
- Essentials supports local text/PDF extraction and English image OCR. Money uses local Tesseract OCR, separates item line totals from charges, and requires human review before saving. First OCR use downloads approximately 8 MB. Runtime/model versions are locked, model downloads are SHA-256 checked at build time, and full third-party licences are deployed.
- Live Chromium at 390 px: encrypted synthetic text and image import; model preparation; correct check-in answer `15:00`; hotel question after an offline hard reload; image OCR after that offline reload. A request-body/URL canary check found no private-document text upload. This targeted browser check is not a full device/network certification.
- Live receipt review extracted Coffee (1, 12.50) and Noodles (2, line total 30.00), accepted separate charges 6.80, and saved a MYR 49.30 bill. Receipt extraction remains editable; answers and OCR require review.
- Live cloud planning completed author consent, exact-text review, generation, draft review/save and itinerary publication with Museum Visit at 10:00, Lunch at 12:00 and a free afternoon. Overview now offers a direct Plan with AI action.
- Fixed the intro's broken Manrope font URL and misleading busy/status copy. Initial audit covered all eight workspace tabs and home widths 360, 390, 768 and 1440 px without horizontal overflow or broken images.
- Models download on demand and are cached as public assets for offline use. Private files remain encrypted in the per-account browser vault. Phone acceptance remains deferred.

## Acceptance still requiring external conditions

- OnePlus 13 checks are deferred at the user's request on 2 December: local model readiness/download, actual offline generation and receipt reading, network/privacy capture, foreground location behavior, and phone notification delivery. Resume when the user is ready. No emulator result establishes these.
- Native push token registration succeeded, but the automated emulator did not display the test notification within 60 seconds. Browser push registration was denied by automated Chromium. Persistent deduplication is tested; actual phone delivery remains to be accepted.
- The user reports saving Render's health-check path as `/healthz`. A fresh live probe returned HTTP 200 with `{"status":"ok"}`. The connected Render service read still reports an empty `healthCheckPath`; the saved setting is recorded as user-reported, with independent configuration confirmation pending. No redeploy or settings mutation was performed in this follow-up.
- Paid Google Places is intentionally disabled. Free OpenStreetMap/Wikipedia discovery is available.
- The recorded hackathon submission deadline was 1 December 2026, 06:00 MYT. No competition submission or acceptance of legal terms was performed. Existing demo video remains a local review artifact.

## Operational limits

Render Free sleeps while idle; maintenance runs while awake. Access revocation/expiry is enforced independently of eventual cleanup. Browser local QA needs WebAssembly, sufficient memory/storage and its initial download; English extractive QA is not general chat. Native local models still depend on device/SDK support. AI answers require review and do not verify documents or payments. Earlier unscoped Android preview files are retained but require reimport/redownload under the correct account. This is a development preview, not a signed app-store release.

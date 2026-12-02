# Release verification — 2 December 2026

The website is live at https://fir-hybrid-ai-bcbdd.web.app. The trusted API remains https://lost-in-api.onrender.com on Render Free; this client release does not change the server deployment or enable billing.

## Implemented and checked

- Native group screens now connect trips, invitations/membership, readiness, photos/reactions, reviewed consented planning, receipt review/bills/claims/proofs, generic push, expiring foreground location sharing, discovery and account deletion. Trip details, receipt items and photo metadata can be edited. Local vault/download storage is scoped per account.
- Web push is opt-in, generic and persistently deduplicated across service worker restarts. Sign-out unregisters the device before ending the session. Account deletion is accessible from the trip library, including accounts with no active trips.
- MIT licence for original code; separate third-party notices and photo credits. Unlicensed legacy destination photos and the seasonal component implementation were replaced before the source snapshot. Live configuration, server credentials and Git history are excluded from the public snapshot.
- Backend: fresh full run passed 81 checks (22 unit/adapter/startup/packaging, 49 service/Rules, 3 callable transport, 7 portable host). Type checking and backend compilation passed.
- Website: 25 tests passed, TypeScript and production build passed. Production dependency audit found zero known vulnerabilities. PDF.js was updated to 6.2.108 and the gRPC override to 1.14.5.
- Android: debug APK, test APK, lint and core checks passed. Core contains 21 passing tests. Lint reports zero errors with existing/style warnings. Native local storage/tamper tests (2) and preview UI test (1) passed on the dedicated emulator.
- Live deployed browser: fresh synthetic account/trip, reviewed itinerary publication, encrypted document import and PDF text extraction, downloaded itinerary and private folder after an offline hard reload, mobile layout without horizontal overflow, and real cloud planning through generation, organiser review, saved draft and version-2 publication. Closing the test trip revokes shared access. AI availability still varies; the tested transient primary failure used one free model fallback.

## Acceptance still requiring external conditions

- OnePlus 13, deliberately last: local model readiness/download, actual offline generation and receipt reading, network/privacy capture, foreground location behavior, and phone notification delivery. No emulator result establishes these.
- Native live multi-account/App Check/media/bill/revocation/deletion test is being rerun. The first run reached repayment confirmation, then correctly hit the one-minute invitation limit in the test harness. The harness now respects that limit; interrupted synthetic accounts were queued for cleanup. A later result supersedes this note.
- Browser push registration was denied by the automated Chromium environment. Persistent deduplication is tested; actual delivery is not yet claimed.
- Render HTTP health path is prepared as `/healthz` in the Blueprint and the live endpoint returns 200, but the service setting still needs dashboard access. The connected Render tools cannot update that field.
- Paid Google Places is intentionally disabled. Free OpenStreetMap/Wikipedia discovery is available.
- The recorded hackathon submission deadline was 1 December 2026, 06:00 MYT. No competition submission or acceptance of legal terms was performed. Existing demo video remains a local review artifact.

## Operational limits

Render Free sleeps while idle; maintenance runs while awake. Access revocation/expiry is enforced independently of eventual cleanup. Local models depend on device/browser support. AI answers require review and do not verify documents or payments. Earlier unscoped Android preview files are retained but require reimport/redownload under the correct account. This is a development preview, not a signed app-store release.

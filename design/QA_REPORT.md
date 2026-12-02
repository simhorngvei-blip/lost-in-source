# Website overhaul verification — 1 December 2026

The redesigned website is deployed at https://fir-hybrid-ai-bcbdd.web.app. This report covers the web release; it does not assert Android parity or universal AI availability.

## Executed checks

| Check | Result | Evidence |
|---|---|---|
| Web TypeScript and Vite production build | PASS | `web-build.log`; Firebase bundle size warning remains |
| Web domain/privacy/provider tests | PASS | 8 tests, including destination month boundary and restricted cloud fallback |
| Eight workspace pages at 1440, 768 and 390 px | PASS | 24 captures, zero horizontal overflow, zero broken images, zero runtime page errors |
| Homepage, sign-in, registration, password reset and library | PASS | Additional rendered captures in the review gallery |
| Two demo travellers: create, invite, join, chat and readiness | PASS | Normal Auth and portable API paths, no production fixture seeding |
| Itinerary day filtering and edited publication | PASS | Day 2 hides Day 1; edited activity publishes and reloads |
| Photo upload, protected retrieval, viewer Next and Escape | PASS | Three local test media uploads; full-size viewer changes images and closes |
| Local document import and text extraction | PASS | Encrypted test TXT imported, extracted into the private assistant context |
| Mobile navigation Escape and labelled menu state | PASS | Escape closes and returns focus; expanded state updates |
| Effects off and prefers-reduced-motion | PASS | Both produce zero atmospheric particles |
| Live sign-in and trip access | PASS | Existing synthetic QA account, production Firebase Auth/App Check |
| Live itinerary publication and protected media retrieval | PASS | Production API saves a synthetic activity; existing protected photo loads |
| Offline hard reload | PASS | Saved production itinerary opens after network is disabled and the page reloads |
| Taste browser inspector | PASS with design warnings | 0 FAIL, 3 WARN; `.taste-skill/inspect/report.json` |
| On-device model availability on all browsers | NOT SUPPORTED universally | Existing hardware/browser restrictions remain; no private cloud fallback |
| Cloud AI generation during this visual overhaul | NOT RETESTED | Previous provider demand error; fallback has unit coverage, not a new live generation claim |

Gallery: `D:/Hybrid AI/output/lost-in-overhaul-2026-12-01/index.html`.
Workspace captures use a clearly identified local demo trip, synthetic names/messages/bills, and licensed photography uploaded as media fixtures. These records are not production content. Public homepage and destination cover photography are editorial imagery with credits.

## Visual review and bounded iteration

1. Replaced the sparse illustration banner with a destination photograph and crew panel; introduced a new public homepage and a photographic trip library. Reworked all eight working pages around clearer titles, shared spacing and appropriate task layouts.
2. Inspected desktop/mobile captures. Replaced the portrait Tokyo cover with a licensed Shinjuku panorama; reduced the phone quick-action strip; added full-size photo browsing and date navigation. Waited for lazy media and map tiles before final captures.
3. Rechecked all three widths, real form submission, media, keyboard Escape and reduced motion. Removed the photograph text shadow flagged by the inspector. Resting app panels have no shadow; overlay shadows are reserved for dialogs.

The three retained inspector warnings are deliberate: the homepage has display-sized typography (the inspector ran in app mode), the paper ground is warm, and the destination/home display uses the established serif alongside DM Sans. The workspace itself uses smaller working titles. Small source-lint warnings about labels/overlay shadows are reviewed design choices, not test failures. No Figma extraction or Impeccable execution is claimed.

## Limits

- Map tiles and place discovery need internet; the saved itinerary and private folder have a separate offline route.
- Snow, sand and other atmosphere are seasonal illustrations, not weather reports. Approximate destination solar time chooses the month; latitude selects hemisphere.
- Unsupported destinations retain an original landmark illustration rather than another city's photograph. Named local photos also match the country.
- Existing opening animation assets remain available from the homepage. Its original Tokyo/Paris/Bali photo provenance is recorded as unresolved in the existing credits file; new journal images have verified Commons licences.
- The Firebase SDK bundle still emits Vite's >500 KB advisory. Map and PDF functionality are split; no new UI runtime dependency was added.


## 2026-12-01 ? full-screen destination wallpaper and intro correction

Final local web test run: 16/16 passing. Production build passed. Full intro playback completed without page errors. Wallpaper desktop/mobile viewport coverage, typography, reduced motion and scroll behaviour verified. No deployment in this pass.

Detailed evidence and limitations: [DESTINATION_ATMOSPHERE_QA.md](DESTINATION_ATMOSPHERE_QA.md).

Readability correction requested by the user: cards and navigation are now fully opaque. Only the full-screen wallpaper remains atmospheric; artwork opacity is 32%. This supersedes the translucent-card direction above. Night panel background is #2b4559, text #f1f4f5; navigation #21384a. Typography metrics are unchanged.


## Latest superseding change ? first animation removed
The earlier intro quality notes describe a now-retired opening. Current entry is the second destination flip only. Browser verification: immediate calendar/looping state, Tokyo -> Kyoto change observed, Tokyo selection completes to workspace, zero first-film/art requests, zero page errors. Five 21st.dev-derived ambient fields render; cards remain opaque rgb(43,69,89), reduced motion returns zero running animations. Desktop screenshot: D:/Hybrid AI/output/motion-qa/wallpaper-21st-night.png; picker: D:/Hybrid AI/output/motion-qa/destination-flip-only.png. No production deployment in this pass.


## Website rework - 2 December 2026

See [WEBSITE_REWORK.md](WEBSITE_REWORK.md) for the implemented selected direction, exact 21st.dev sources and licensing decision; [REWORK_QA.md](REWORK_QA.md) records desktop/mobile interaction checks, performance corrections, audit exceptions and test limits. No deployment or new package installation.

# Website rework verification — 2 December 2026

## Tested

- PASS: 20 web tests, including four new palette tests covering Japanese regional treatments, hemisphere, IANA-local month boundary, Egyptian winter and unknown-place fallback. Existing Tokyo blanket-snow assertions were updated to the newly agreed regional winter treatment.
- PASS: production TypeScript/Vite build. Existing shared Firebase bundle-size advisory remains; no new packages installed.
- PASS: real homepage at 1440, 768 and 390 CSS pixels. Destination arrows change postcards; the primary action opens the second flip animation. First intro DOM absent; no first-animation assets requested.
- PASS: production Overview, Itinerary, Photos, Chat, Map, Money and Essentials components rendered with labelled local fixtures at 1440 and 390. No page exceptions or horizontal overflow. Fixtures intercept Firebase/hooks only in the browser QA context; no writes to real accounts.
- PASS: map modal opens with loaded Leaflet tiles and returns on Escape. At 390 × 844 the expanded map is 370 × 824, contained in the viewport with focus inside it.
- PASS: photo dialog advances to 2 of 3 with ArrowRight; Escape closes it. Upload selection displays `review.png`. No upload was submitted.
- PASS: Essentials selection updates underline geometry to 108px wide, 102px offset in the tested viewport.
- PASS: night photo panels are opaque; light text on the dark green cultural surface. The earlier transparent photo-caption regression was found visually and fixed.
- PASS: reduced-motion workspace has zero running animations. Hidden-document simulation changes scene motion to off.
- PASS: actual scroll changes gallery transforms and triggers five reveal regions. Native scrolling stays intact.

## Rendering performance

Headless Chromium, 1440 × 900, DevTools 4× CPU slowdown; indicative of this test environment, not a physical-device or universal frame-rate guarantee.

- Initial full-screen animated gradients/clouds: median 99.9ms, p95 183.3ms. Rejected.
- Final: large translucent colour fields static, small scenery animations retained, six seasonal particles. Median 33.3ms, p95 33.4ms, 1 of 90 frames over 34ms; nine animations running in the spring scene.
- No WebGL dependency or GPU-only content. The CSS/SVG experience remains usable without a shader.

## Taste audit and deliberate design exceptions

Final marketing inspector at 1440/768/390: **0 FAIL, 5 WARN with explicit allowances**. This is not an unqualified default-rules pass.

Allowances: existing eyebrow copy and hairlines retained to preserve the user's liked layout; paper shadows and feature cards support their selected postcard/stack references; the still-page numerical threshold is waived because observed scroll/interaction motion is intentionally restrained; small photo-credit text is retained. Main marketing body copy was raised to 16px and contrast corrected.

Remaining warnings: existing serif/sans marketing pairing; two outlined carousel controls; warm paper palette; ten computed sizes including responsive display sizes; no video on the homepage. These support the approved travel-journal and second-animation direction. No extra video was added simply to satisfy the inspector.

The skill's `scenes.mjs` was also executed. It flags “never started” because it requires its own Stage.init runtime. This site uses native CSS/IntersectionObserver motion, so that result is **not a pass and not applicable as a runtime test**. Native browser scroll transforms/reveals were checked separately. Its contact sheets remain in `design/rework-scroll-review/`.

Visual critique: photographic hierarchy 4/5, type/readability 4/5, destination specificity 4/5, interaction restraint 4/5. Remaining limitation: unsupported destinations use the generic landscape family; this is not a bespoke landmark library for every world city.

## Evidence and scope

- `design/rework-home-final/`: inspector screenshots/report.
- `D:/Hybrid AI/output/motion-qa/rework-*`: homepage, spring/night/Giza scenery, seven desktop/mobile component views, expanded map and upload dialog.
- `web/tests/workspace-review.tsx`: labelled development-only composition, production components with browser-side test fixtures. The production build has a single index entry.
- Live authenticated backend writes, actual photo uploads, cloud AI billing/generation, real group geolocation, physical Android testing and deployment: **NOT TESTED / NOT PERFORMED in this design pass**.
- Original backend, Android and other pre-existing dirty changes were not reset or stashed.

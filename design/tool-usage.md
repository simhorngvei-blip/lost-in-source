# Tool usage

## Complete overhaul — 1 December 2026

- Re-read design-studio and design-taste-frontend; ran Taste draw for workspace with editorial-greeting seed 1518712908. The new proposal follows the user's photo-led social direction.
- Searched official 21st MCP metadata for photo gallery/travel cards. Reused the already integrated seasonal component; no further paid retrieval or generation.
- Taste source lint: eight reviewed warnings, no failures. Browser inspector at 1440/768/390: zero failures and three intentional design warnings (warm paper, mixed display/body type, large public-homepage title).
- Playwright: 24 workspace captures across three widths, zero horizontal overflow, broken images or runtime page errors. Also captured homepage, library and authentication flows. Executed two-traveller demo and live acceptance checks documented in `QA_REPORT.md`.
- Wikimedia Commons API supplied verified author/licence metadata for the new Tokyo and Giza photographs. Sharp produced local WebP derivatives. No generated imagery or new UI runtime dependencies.
- The notes below describe earlier work; their inspector/lint results are superseded by this release's results.

## Earlier implementation

- Read and applied design-studio and its relevant quality/integration references.
- Ran design-taste-frontend `draw.mjs --app`, editorial-greeting seed 343341873; retained palette/type for the existing brand and destination brief.
- Ran Taste `lint.mjs web/src --app --json`: final scan has zero findings.
- Ran Taste `inspect.mjs` at 1440/768/390. Its initial unauthenticated root scan could not see headings inside the preserved opening iframe and reported one heading failure. This is recorded, not reported as a clean inspector pass. Authenticated workspace screens are reviewed with Playwright.
- Read figma-design-to-code. No Figma link was provided and no Figma tool was invoked.
- Used official 21st MCP search, usage and component retrieval for Snow Flakes (5106). Adapted the source into `Atmosphere.tsx`; added motion/accessibility limits and visible source credit. No paid generation or upgrade.
- Used Firebase CLI and authenticated API helpers for the web app, Auth verification, App Check, public config and AI configuration. Billing remains disabled. AI Logic already had the Gemini Developer provider enabled; authenticated-only access was enabled.
- Used Context7 and official Firebase documentation for current SDK hybrid inference and App Check APIs.
- Used React best-practices guidance for lazy map loading, shared live subscriptions, hook cleanup, safe DOM map labels and error handling.
- Playwright exercises actual UI against Firebase demo emulators; fixtures are test-only. Screenshots are rendered application captures, not generated mockups.

Relevant provider references: https://21st.dev/terms , https://firebase.google.com/docs/ai-logic/hybrid/web/get-started , https://overpass.private.coffee/ , https://www.mediawiki.org/wiki/API:Geosearch .


## 2026-12-01 ? full-screen destination wallpaper and intro correction

Used design-studio and design-taste-frontend guidance, local React/SVG/CSS, Playwright screenshots and computed-style/runtime checks, the Taste inspect.mjs CLI, Node tests and Vite build. No new 21st, Figma, paid generation or deployment call was needed. Existing seasonal implementation/credits preserved. PDF.js loading-task cleanup adapted to the concurrently installed library version and checked with browser PDF extraction.

Detailed evidence and limitations: [DESTINATION_ATMOSPHERE_QA.md](DESTINATION_ATMOSPHERE_QA.md).


## 2026-12-01 ? actual 21st.dev integration
Called official 21st MCP get_usage, three catalog searches, then get_component({id:2068}). Free quota was 2/2; one retrieval consumed, one remains. No paid generation/AI call. Reviewed source and MIT declaration on the component's official page; adapted without next-themes/classnames or any package install. The five-field animation is in BackgroundGradientAnimation.tsx and destination-scene.css; visible credit is in the workspace footer. Considered but did not retrieve/install Gravity Stars, Cloudscape, Shader Sky or Nebula Space Background. Browser checks and npm build/tests are recorded in QA_REPORT.md.
## 2026-12-01 — user selection research, no website changes

Prepared `UI_UX_CHOICES.md` with 32 selectable background/hero/scroll/card/pop-up/UI options and six custom Lost In concepts. Used the official 21st.dev MCP for 18 targeted catalog searches and a quota check; no new component-code retrieval, paid generation, installation or deployment. Opened selected official component pages to check public descriptions and declared dependencies/licences. Inspected the current destination-flip screenshot, homepage source and design constraints. Saved the catalog research in `ui-choice-research-2026-12-01.json`. Descriptions of proposed use, fit and effort are design judgements, not runtime verification or popularity rankings. The existing website is preserved pending the user's choices.



## Website rework - 2 December 2026

See [WEBSITE_REWORK.md](WEBSITE_REWORK.md) for the implemented selected direction, exact 21st.dev sources and licensing decision; [REWORK_QA.md](REWORK_QA.md) records desktop/mobile interaction checks, performance corrections, audit exceptions and test limits. No deployment or new package installation.

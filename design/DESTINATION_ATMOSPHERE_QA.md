# Destination wallpaper and first intro QA ? 2026-12-01

## Approved direction and implementation
The user's latest clarification supersedes the earlier banner proposal: scenery fills the entire visible trip workspace behind navigation, header, page content and footer. It remains fixed while scrolling and is an inherent destination treatment, not a selectable theme. The production scene/season toggle has been removed. OS reduced-motion preferences remain respected.

Original SVG landmarks provide city, pyramid, coast, mountain and old-town variants. Tokyo alone gets the Tokyo-style tower. Coordinates and the current instant determine daylight; known IANA zones supply destination civil time. Missing coordinates use a static daytime illustration. Existing seasonal effects remain illustrative, not measured weather. No location permission or weather service is required.

DM Sans remains the working UI font. Working page titles are 600 32px/1.2 desktop and 28px/1.2 phone; section titles are 600 18px/1.35; body text is 14px/1.65. Destination/day phase never changes these metrics. The established serif wordmark retains its identity role. Night surfaces and text tokens change together. The wallpaper uses no blur or text scaling. Latest readability correction: panels and navigation are fully opaque, with destination-tinted colours and stronger boundaries. Wallpaper artwork is reduced to 32% opacity; the full-screen sky remains behind the application.

Scroll motion is bounded to 28px of background drift via one requestAnimationFrame per scroll update. Below-fold sections enter once over 650ms with 12px translation and opacity; content is never hidden pending JavaScript. Hidden tabs pause animation. Reduced motion disables CSS animation, drift and content entrances. No new runtime package was introduced.

## Verification
- PASS: npm run test --prefix web ? 16 tests, zero failures.
- PASS: npm run build --prefix web ? TypeScript, Vite and offline shell packaging completed. Existing Firebase chunk-size advisory remains.
- PASS: desktop wallpaper bounds exactly 1440 x 900 at (0,0), including after scrolling; mobile 390 x 844 at (0,0). No horizontal overflow.
- PASS: Tokyo, Giza, Bali, Zermatt and Rome all retain identical computed heading/body fonts and have no phone overflow.
- PASS: current clock/solar tests include Tokyo phases, DST, polar night/day, missing coordinates and date line.
- PASS: scroll drift changes with scroll; mobile below-fold panel receives its entrance class. Reduced-motion check returns transform:none and zero running animations.
- PASS: document-hidden event switches scene motion off; visibility return switches it on.
- PASS: visual captures inspected for desktop day/night, mobile night and landscape variants. Initial letterbox seams were removed with extended ground paths and full-screen composition.
- PASS: current final intro plays through to the destination picker with zero browser page errors. Version 2.2-bounded-map-hd-cels.
- PASS: redundant exterior first frame removed; first drawn cel is walk-1. Four 1280px transparent character cels replace the low-resolution close-up sheet.
- PASS: map camera bounds cover all viewport corners, including portrait and camera roll; map-only shot excludes room/frame overlap. Final map and dart-throw screenshots inspected. Portrait empty strip corrected.
- PASS: earlier full desktop and phone playback, Skip/Replay and reduced-motion bypass checked during this same implementation pass.
- PASS: PDF extraction returns the synthetic fixture text after matching the locally upgraded PDF.js API/worker. Cleanup uses the loading task API; temporary fixture removed.
- PASS: scoped git diff --check.

## Performance and limits
Static room/rear-character layers are cached. Desktop 1440x900 RAF sampling improved from median 16.7ms / p95 50ms to median 16.7ms / p95 33.4ms; 12 intervals still exceeded 50ms in the latter run. This is not a zero-jank or guaranteed 60fps certification. GPU-disabled/CPU-throttled playback was not tested. Background friends retain the softness of their original source art; the principal dart character now uses the HD cels.

This pass was reviewed locally, not deployed. Signed-in live trip data flows and every authenticated page were not re-exercised; shared workspace and offline integration compile, and the isolated preview uses the actual scene, typography and shell styles with explicitly labelled sample content. Preview destination/time controls exist only in scene-preview.html, excluded from production builds. The existing public homepage and second destination flip animation were preserved.

Taste inspector's initial banner report is superseded by wallpaper-review. A later transparency-related contrast finding prompted the opaque-panel correction; the final inspector was rerun. Sky gradients and established warm brand surfaces are explicit user-directed exceptions; no claim of a new Impeccable or Figma execution is made. The final inspector remains a heuristic review, not functional certification.

## Review links and artifacts
- Local wallpaper: http://127.0.0.1:5173/scene-preview.html
- Local first intro: http://127.0.0.1:5173/intro/journey/index.html
- D:/Hybrid AI/output/motion-qa/wallpaper-day-desktop.png
- D:/Hybrid AI/output/motion-qa/wallpaper-night-desktop.png
- D:/Hybrid AI/output/motion-qa/wallpaper-night-mobile.png
- D:/Hybrid AI/output/motion-qa/intro-final-desktop-0.png
- D:/Hybrid AI/output/motion-qa/intro-final-desktop-10.94.png
- D:/Hybrid AI/output/motion-qa/intro-final-desktop-16.1.png

Solar calculation reference: https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF

## Final readability audit
Final production build passed after the opaque-surface correction. Computed night card colours are background rgb(43,69,89), text rgb(241,244,245), giving 9.05:1 contrast. Sidebar is opaque rgb(33,56,74); scenery opacity is 0.32. Updated desktop day/night and mobile night captures were inspected.

Final Taste inspector no longer reports contrast failure or tiny text. It retains a button-fx flag for the deliberate 3px inset active-navigation indicator (not a glow), plus warnings for the established serif wordmark, user-requested coloured destination canvas, stronger borders and unequal preview card content heights. The border heuristic ignores the border colour's alpha. These were reviewed as intentional choices; the inspector process therefore still exits 1 and is not claimed as an all-pass result. Raw report: wallpaper-review/report.json.


## Latest superseding change ? first animation removed
The earlier intro quality notes describe a now-retired opening. Current entry is the second destination flip only. Browser verification: immediate calendar/looping state, Tokyo -> Kyoto change observed, Tokyo selection completes to workspace, zero first-film/art requests, zero page errors. Five 21st.dev-derived ambient fields render; cards remain opaque rgb(43,69,89), reduced motion returns zero running animations. Desktop screenshot: D:/Hybrid AI/output/motion-qa/wallpaper-21st-night.png; picker: D:/Hybrid AI/output/motion-qa/destination-flip-only.png. No production deployment in this pass.

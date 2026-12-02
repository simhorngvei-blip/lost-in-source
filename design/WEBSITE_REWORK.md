# Lost In website rework — 2 December 2026

Implemented locally from the user's selected UI/UX options. Preserve the current website's travel-journal identity and the second destination flip; enrich it with photographic depth, destination atmosphere and purposeful interaction. This is a reviewable implementation, not a deployment or design freeze.

## What changed

- Homepage: three destination postcards with previous/next buttons, keyboard arrows, selected-location controls, layered paper, scroll parallax and an unfurling destination gallery. Existing photographs and credits remain. The second destination flip remains the main start action; the first dart animation stays removed.
- Workspace, map and essentials: automatic destination/season palettes, full-viewport scenery, destination-local daylight and night surfaces. Cards, photo captions and navigation are opaque. DM Sans remains the working UI face; DM Serif Display retains its existing marketing/wordmark role.
- Scenery: layered city windows, Tokyo tower/train, Japanese temple roofs, pyramids/dunes, coast/water/boat and mountain landscapes. Japan's spring adds a blossom branch and drifting petals. Autumn adds leaves; snowy destinations receive seasonal snow. These are illustrations, not weather or bloom forecasts.
- Palettes: Japan has four seasonal treatments; Egypt, Bali, Morocco, Alpine locations and Cape Town have place-inspired treatments. Other destinations retain the existing landscape fallback. Tropical places do not receive northern winter snow. Tokyo winter uses lantern/city light; Sapporo/Nagano receive snow. Seasonal mapping is deliberately illustrative, not a festival calendar.
- Photos: paper-like cards, clear solid captions, opening dialog, previous/next keyboard navigation, upload dropzone and native file selection.
- Map: the existing Leaflet instance expands into a native modal and returns without remounting. Escape, focus containment and resize handling remain native. The map provider and location-sharing consent flow are unchanged.
- Working UI: animated active-tab underline, actual trip preparation checklist, update indicator, and a thinking indicator tied to the real cloud-draft request.

## 21st.dev sources and limits

21st.dev is the primary interaction reference catalog. The accepted codes are guidelines, not a requirement to install every alternative simultaneously.

| Selected guidance | Implementation |
| --- | --- |
| B2 Shader Sky / B3 Cloudscape | Original CSS sky and SVG atmosphere guided by their soft layered appearance; no copied shader source. |
| H2 Hero Carousel / H5 Image Stream Hero | Controllable postcard carousel plus a scrolling photographic gallery. No perpetual image tunnel competing with the destination flip. |
| S2 / S3 / S5 | Mobile feature stack, bounded native scroll parallax and perspective movement in destination photographs. No wheel interception. |
| C1 / C3 | Layered postcard hero and photographic cards, with keyboard navigation in the photo viewer. |
| P1 / P5 | Native dialogs with entrance transitions and trip-update indication. Dialogs retain focus containment and Escape. |
| U1 / U3 / U4 / U5 / U6 | Moving tab underline, file dropzone, real request status, data-driven checklist, expanded map. |

**Actual incorporated component:** [Background Gradient Animation by Ali Imam / designali-in](https://21st.dev/@designali-in/components/background-gradient-animation), previously retrieved under MIT; attribution remains in the website and THIRD_PARTY_NOTICES.md. In this pass its large translucent fields are static for rendering performance; SVG scenery carries continuous motion.

**Retrieved and reviewed, not copied:** [Cloudscape by Aman Shakya](https://21st.dev/@amanshakya307/components/cloudscape), MCP demo 18064. Its [author licence](https://github.com/AmanShakya0018/forgeui/blob/main/LICENSE) permits application use but restricts redistribution. This project has a source-release workflow, so the shader was not incorporated. The original CSS clouds do not reproduce the noise shader. One free retrieval consumed; no paid generation, installation or new dependency.

Other references, authors and direct URLs remain in [UI_UX_CHOICES.md](UI_UX_CHOICES.md). No claim that every shortlisted component's source was installed or audited.

## Motion and readability

- Large full-screen translucent layers are static after the slowed-device test exposed expensive repainting. The city, train, small clouds, branch, petals and seasons retain motion.
- Six visible seasonal particles; no text or UI blur. Scroll motion is bounded and handled by one scheduled animation frame per scroll update.
- Hidden tabs pause scenery motion. Reduced motion removes animations and particles while preserving all content and interactions.
- No wallpaper selector in production. Date/sky switches exist only in development review pages.

## Review links

- Website: http://127.0.0.1:5173/
- Destination / seasonal preview: http://127.0.0.1:5173/scene-preview.html
- Production-component fixture review: workspace-review.html is for automated browser testing with explicit module interception. It is not an alternate backend or production page.

Screenshots are under `D:/Hybrid AI/output/motion-qa/`, named `rework-*`. See [REWORK_QA.md](REWORK_QA.md) for test boundaries and findings.

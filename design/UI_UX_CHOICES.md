# Lost In — UI, background and motion choice sheet

Prepared 1 December 2026. Primary component source: **21st.dev**.

**Goal:** make the current website more attractive while retaining its layout, typography, useful screens and social travel identity. The second animation — the destination flip picker — sets the mood. This is a selection document; these proposals have not been applied to the site.

## Start here

My strongest direction is **a cinematic travel journal**: destination photography, a warm paper flip board, solid readable cards, restrained depth, and a few satisfying interactions.

The current gradient-and-line-art wallpaper provides atmosphere, but it does not carry the photographic impact of the second animation. To match that animation more closely, I recommend **B1: destination photo wallpaper**, with the existing gradient used only as a quiet colour treatment.

For a first round, choose:

| Decision | My pick | Why |
| --- | --- | --- |
| Workspace background | **B1**, rather than a shader | Closest to the full-screen destination photography you like |
| Homepage hero | **H1** | Improves the postcard hero you already like without rebuilding its layout |
| General scroll movement | **S1** | Adds polish throughout the site with little disruption |
| A memorable scroll section | **S4** | Turns the itinerary into a visual journey |
| Photo interaction | **C1** on Overview; retain a useful gallery on Photos | Social and tactile, with a clear purpose |
| Rich detail pop-up | **P1**, with **P2** behaviour on phones | A place/photo opens naturally into more information |
| Everyday feedback | **P4** | Small confirmations keep the app feeling responsive |
| A signature Lost In moment | **X2** | A brief travel-stamp confirmation gives the brand character |

These are recommendations, **not pre-approved selections**. You can choose any combination, keep the current version, or reject a category.

### How to make your choices

Use the IDs in this document. A reply can be as simple as:

> Background B1. Keep H1. Add S1 and S4. I like C1, P1 and P2. Skip all shader backgrounds. Try X2.

Or fill in:

| Category | Want | Do not want | Notes |
| --- | --- | --- | --- |
| Background |  |  |  |
| Hero |  |  |  |
| Scroll |  |  |  |
| Photos/cards |  |  |  |
| Pop-ups/feedback |  |  |  |
| Smaller UI elements |  |  |  |
| Signature ideas |  |  |  |

**Reading the tables:** “Small / Medium / Large” is my estimated integration effort relative to our existing app, not a delivery promise. “Recommended / Optional / Experimental” describes fit for Lost In. Links open the actual component page; use its **Preview** to inspect the motion. Component appearance will be adapted to our fonts, colours and content.

## 1. What makes the second animation work

The current destination picker has:

- Full-screen place photography that makes the destination immediately recognisable.
- A quiet dark overlay supporting a clear central focal point.
- Warm paper tiles and a mechanical split-flap movement.
- Large destination lettering, small travel labels and generous space.
- A deliberate sequence: explore, choose, settle, enter the trip.

The useful principle is **one expressive focal point at a time**. The homepage can be immersive; planning, documents, maps and expense screens should remain easy to use.

### Design rules to carry forward

- Keep the existing website structure and approved home design.
- Keep the first friends/dart animation removed; preserve the second flip animation.
- Fill the entire visible destination workspace with the background, including areas around the UI.
- Make the wallpaper automatic for the destination, with destination-local day/night treatment and illustrative seasonal details.
- Keep cards, navigation and form surfaces solid. Background scenery must not show through working text or receipts.
- Retain consistent font families, heading levels, weights and spacing across destinations. Changing cities must not change the typeface.
- Apply day/night colour grading to photography; do not pretend one daytime photo is an authentic night photograph. Use a verified matching night photo where available.
- Keep actual current weather separate from illustrative seasons. A cloudy shader does not represent a weather report.
- Let people scroll normally. Movement should work with keyboard and touch and have a reduced-motion alternative.
- Keep pop-ups tied to actions or relevant events. No repeated unsolicited welcome or promotional interruptions.

## 2. Backgrounds — choose one main direction

### B1 — Cinematic destination photo wallpaper — **Recommended**

**Source:** [Parallax Image — pulkitxm](https://21st.dev/@pulkitxm/components/parallax-image), demo **20023**.

**In Lost In:** use a correctly matched destination photograph across the full viewport. Move the background a small distance as the page scrolls, with a destination-coloured wash. Solid cards sit above it. On the homepage the image can be more expressive; in the workspace it stays quieter.

**Why it fits:** closest to the visual appeal of the second animation. Tokyo feels like Tokyo immediately; Egypt can show the actual place rather than a generic desert.

**Trade-off:** needs carefully selected, licensed, compressed day/night images and good crops on phones. A custom destination without suitable photography keeps a neutral destination illustration. Private group photos are never automatically used as wallpaper.

**Effort:** Medium. **Decision:** [ ] Want · [ ] Skip · [ ] Try a sample first

### Other background choices

| ID | Source | What it would look like in Lost In | Fit / effort / caution |
| --- | --- | --- | --- |
| **B2** | [Shader Sky — radiumcoders](https://21st.dev/@radiumcoders/components/shader-sky), **38978** | A softly moving sky above the existing destination silhouettes | Optional / Large. WebGL; test lower-powered devices and provide a static fallback. Its default dark sky is not an accurate destination night cycle. |
| **B3** | [Cloudscape — amanshakya307](https://21st.dev/@amanshakya307/components/cloudscape), **18064** | A dreamy cloudlike colour field behind the UI | Optional / Large. More atmospheric than place-specific; WebGL. Choose this instead of B2, not in addition. |
| **B4** | [Background Gradient Animation — designali-in](https://21st.dev/@designali-in/components/background-gradient-animation), **2068** | The existing gentle animated destination-colour foundation with landmark artwork | Keep-current option / Small. Already adapted locally. Comfortable, but weaker than photography at matching the second animation. |
| **B5** | [Nebula Space Background — 1haim](https://21st.dev/@1haim/components/nebula-space-background), **39019** | Subtle drifting night-sky colour and sparse stars | Experimental / Medium–Large. Could suit a stargazing trip, but a space aesthetic is a weaker match for ordinary city trips. |

**My choice:** B1, keeping B4 only as a subdued tint if needed. Keep the cute skyline lights and seasonal details sparse. Do not combine a photographic wallpaper, moving cloud shader, stars and strong particles on the same screen.

**Your choice:** ________________________________________

## 3. Heroes — enhance the current home or choose a bigger change

| ID | Source | Proposed use | Fit / effort |
| --- | --- | --- | --- |
| **H1** | Existing Lost In postcard hero, with [Parallax Image](https://21st.dev/@pulkitxm/components/parallax-image), **20023**, as the motion reference | Keep the current headline, CTA and Kyoto postcard composition. Add a restrained photo-depth movement and a one-time entrance; the type stays still and sharp. | **Recommended / Small–Medium.** Best preservation of the homepage you like. |
| **H2** | [Hero Carousel — crafterui](https://21st.dev/@crafterui/components/hero-carousel), **24752** | Destination photos form a cinematic filmstrip; the selected destination opens up and sets the surrounding colour. | **Closest bold alternative / Large.** Strong photographic connection to the picker, but changes the current hero substantially. Keep wheel input from trapping normal page scrolling. |
| **H3** | [Hero Section with Cards — scrollxui](https://21st.dev/@scrollxui/components/hero-with-cards), **31460** | A few travel snapshots fan out beneath the current introduction. | **Recommended alternative / Medium.** Social, tactile and warm. Use a single card fan, without another competing carousel. |
| **H4** | [Orbital Gallery Hero — designali-in](https://21st.dev/@designali-in/components/orbital-gallery-hero), **43175** | Destination photos slowly orbit the main invitation to travel. | Optional / Large. Memorable but more decorative; simplify or stop the orbit on phones. |
| **H5** | [Image Stream Hero — ruixen.ui](https://21st.dev/@ruixen.ui/components/image-stream-hero), **24377** | Destination images travel outward through perspective. | Experimental / Large. A strong showcase effect; sustained movement competes with reading and needs a static mode. |

**Choose one hero approach.** H1 preserves the current design most closely. H2 is the option to inspect if you want a much more cinematic opening section while retaining the same brand.

**Your choice:** ________________________________________

## 4. Scroll animations — one general treatment, at most one showcase sequence

| ID | Source | Proposed use | Fit / effort |
| --- | --- | --- | --- |
| **S1** | [Scroll Reveal — cnippet-dev](https://21st.dev/@cnippet-dev/components/scroll-reveal), **18674** | Cards and section groups gently enter once when they reach the viewport. Use a short fade and small upward movement, with a slight stagger between related items. | **Recommended / Small.** Suitable across the homepage and workspace. No text blur. |
| **S2** | [Scroll Stacking Cards — kedhareswer](https://21st.dev/@kedhareswer/components/tilt-stack-scroll), **44650** | Three homepage photo cards stack as you read about planning, sharing and exploring. | Optional / Medium–Large. Use in one homepage section; keep the real itinerary as a normal scrollable list. |
| **S3** | [Zoom Parallax — shaban](https://21st.dev/@shaban/components/zoom-parallax), **5967** | A destination photo composition expands during one section of the homepage. | Optional / Large. High visual impact; simplify to a static photo grid on phones and reduced motion. |
| **S4** | [Scroll animated timeline — ibrandify](https://21st.dev/@ibrandify/components/scroll-timeline), **35029** | A route line draws alongside itinerary stops as they enter view. Current day and stop names remain readable throughout. | **Recommended / Medium.** Makes the travel story clearer. Scroll progress must not imply a stop is completed. |
| **S5** | [3D Parallax Unfurling Gallery — piyushxdev](https://21st.dev/@piyushxdev/components/3d-parallax-unfurling-gallery), **20039** | A wall of travel memories unfurls in depth near the end of the homepage. | Experimental / Large. Impressive for a showcase, but unnecessarily elaborate for browsing actual group photos. |

**My choice:** S1 + S4. If you also want a homepage spectacle, choose **one** of S2, S3 or S5.

**Your choice:** ________________________________________

## 5. Cards, photos and social details

| ID | Source | Proposed use | Fit / effort |
| --- | --- | --- | --- |
| **C1** | [Photo Deck — sajad](https://21st.dev/@sajad/components/photo-deck), **46730** | A small stack of actual trip photos on Overview, with captions, arrows and swipe. Feels like passing printed photos around. | **Recommended / Medium.** Particularly close to the warm paper feel of the flip tile. Use the full album for large collections. |
| **C2** | [Masonry Lightbox — ayushmxxn](https://21st.dev/@ayushmxxn/components/masonry-lightbox), **26223** | A photo-led album with varied image proportions and an expanded image viewer. | **Recommended / Medium.** A more expressive Photos page. Keep chronological/day filters and avoid layout shifts as images load. |
| **C3** | [Stacked Card Image Carousel — kedhareswer](https://21st.dev/@kedhareswer/components/card-deck-carousel), **36181** | A flickable stack for destination suggestions or recent memories. | Optional / Medium. Alternative to C1; choosing both stacks is redundant. |
| **C4** | [Parallax Card — ravikatiyar162](https://21st.dev/@ravikatiyar162/components/parallax-card), **7765** | A destination preview tilts slightly as the desktop pointer moves. | Optional / Medium. Use only on image cards; keep forms, documents and money rows still. Tap opens normally on phones. |
| **C5** | [Avatar Group with Tooltip — ozantekin](https://21st.dev/@ozantekin/components/avatar-group-with-tooltip), **1692** | Group members subtly separate on hover/focus, with their names and roles. | **Recommended / Small–Medium.** Adds personality without changing the main layout. Labels must also work by touch and keyboard. |

**My choice:** C1 on Overview + C2 for Photos + C5 for the crew. Keep existing photo access controls; visual components do not add sharing permissions.

**Your choice:** ________________________________________

## 6. Pop-ups, drawers and feedback

“Pop-up” can mean an intentional detail view, a confirmation, a notification or a small menu. These should feel related, rather than using a different animation for every feature.

| ID | Source | Proposed use | Fit / effort |
| --- | --- | --- | --- |
| **P1** | [Morphing Dialog — patrick-xin](https://21st.dev/@patrick-xin/components/morphing-dialog), **25363** | An attraction/photo card expands from the clicked position into a detailed view, then returns to the same card on close. | **Recommended / Medium.** Strong visual continuity. Avoid applying it to every dialog. |
| **P2** | [Adaptive Sheet — adit-firdaus](https://21st.dev/@adit-firdaus/components/sheet), **43698** | Attraction details, a receipt or an invite become a bottom sheet on phones and a dialog on desktop. | **Recommended / Medium.** Useful for the map; keep selected pin and context visible behind it. |
| **P3** | [Expandable Dialog — patrick-xin](https://21st.dev/@patrick-xin/components/expandable-dialog), **25366** | A compact AI draft or receipt preview can expand for reading or editing. | Optional / Medium. Avoid multiple nested dialogs; a long itinerary may be better on its own page. |
| **P4** | [Sonner Toast with Undo — bundui](https://21st.dev/@bundui/components/toast1), **19941** | A brief “Photo added”, “Invitation copied” or reversible-action confirmation. | **Recommended / Small–Medium.** Undo appears only when the app can actually reverse that operation. Do not auto-dismiss important errors. |
| **P5** | [Avatar Notifications — ruixen.ui](https://21st.dev/@ruixen.ui/components/avatar-notifications), **7045** | A compact “Around the trip” notification popover with recognisable people and events. | Optional / Medium. Use a calm unread dot instead of perpetual blinking; retain generic private notification content where appropriate. |

**My choice:** P1 for rich photo/place details, P2 for responsive behaviour, P4 for action feedback. Nearby-attraction alerts should appear once with an action to view details, not seize the screen repeatedly.

**Your choice:** ________________________________________

## 7. Smaller UI elements that make the app feel finished

| ID | Source | Proposed use | Fit / effort |
| --- | --- | --- | --- |
| **U1** | [Animated Tabs — educalvolpz](https://21st.dev/@educalvolpz/components/animated-tabs), **24930** | A sliding active marker for itinerary days, photo filters and the private/saved folder tabs. | **Recommended / Small–Medium.** Keep label widths stable and keyboard operation intact. |
| **U2** | [Flip Clock — satoriui](https://21st.dev/@satoriui/components/flip-clock), **20059** | A compact countdown until the trip starts, styled like the existing paper flip tile. | Optional / Medium. Flip days/hours only when needed; avoid a constantly flipping seconds clock. |
| **U3** | [File Dropzone — amankaushik481](https://21st.dev/@amankaushik481/components/file-dropzone), **47199** | Clear photo/receipt/document selection, progress, failures and retry states. | **Recommended / Medium.** Private documents retain the local processing path. Progress must reflect real work, not a decorative timer. |
| **U4** | [Thinking Indicator — re-cinq](https://21st.dev/@re-cinq/components/thinking-indicator), **37466** | A quiet AI working state, with explicit local/cloud labels supplied by our app. | **Recommended / Small.** An indicator is not evidence that a model is available; keep honest error/cancel states. |
| **U5** | [Onboarding Checklist — infiniterraetincelle](https://21st.dev/@infiniterraetincelle/components/onboarding-checklist), **48063** | “Before we go”: invite the crew, confirm dates, save the itinerary and complete readiness checks. | **Recommended / Medium.** Display self-reported readiness accurately; never imply passport/visa verification simply because a box is ticked. |
| **U6** | [Expanded Map — dev.shejanmahamud](https://21st.dev/@dev.shejanmahamud/components/expanded-map), **21987** | A small place preview opens into a larger map/detail view. | Optional / Medium–Large. Borrow the interaction while preserving the current map provider and real data. |
| **U7** | [Hover animation Button — moazamtrade](https://21st.dev/@moazamtrade/components/hover-animation-button), **6481** | Reference for a restrained CTA hover/press state, adapted after checking its preview/source. | Optional / Small–Medium. Catalog detail is sparse; this is a candidate, not an approved motion specification. Prefer a simple arrow movement over an attention-grabbing loop. |

**My choice:** U1 + U3 + U4 + U5. U2 is a nice brand detail if you enjoy the flip-board motif beyond the picker.

**Your choice:** ________________________________________

## 8. Distinctive Lost In ideas — optional custom combinations

These are **my proposals**, not ready-made 21st.dev components. The linked references provide part of the interaction; new Lost In artwork, states and data bindings would be needed.

| ID | Idea | How it works | Reference / my judgement |
| --- | --- | --- | --- |
| **X1** | Destination handoff | After the flip settles, its warm tile becomes the workspace's destination label while the same destination photo carries through behind it. | Existing picker + P1's shared-element concept. **Strong brand fit / Large.** Coordinate the iframe handoff and loading state carefully. |
| **X2** | Passport-stamp confirmation | A small original “Plan confirmed” or “Ready to go” stamp lands once after an actual successful action. No full-screen celebration. | Custom visual + P4 feedback. **Recommended / Small–Medium.** Display ordinary confirmation text alongside it. |
| **X3** | Boarding-pass trip card | A trip card contains destination, actual dates and crew; opening it reveals more like a folded ticket. | P1 + U2. **Strong fit / Medium–Large.** Decorative ticket styling must not make it look like an actual boarding pass or travel document. |
| **X4** | A route drawn through the day | The itinerary uses a thin route line with numbered stops and a gentle reveal as you scroll. Completed states come from real user actions, separately. | S4. **Recommended / Medium.** Helpful as well as attractive. |
| **X5** | Nightfall in your destination | Gradual colour changes around dawn/dusk; in Tokyo a few city windows warm up, in Bali the water darkens, in Giza the sky cools. | B1 or B4 + existing solar logic + custom details. **Recommended / Medium–Large.** Keep local-time accuracy; weather stays illustrative. |
| **X6** | A little “wish you were here” deck | The Overview photo deck gains date/place captions from the uploaded photo information that users choose to share. New photos settle gently onto the stack. | C1. **Strong social fit / Medium.** Do not expose hidden EXIF location or invent captions. |

**My favourite combination:** X1 eventually, X2 early, and X4 as the main itinerary treatment. X5 provides the destination-specific personality you originally requested.

**Your choice:** ________________________________________

## 9. Familiar patterns versus more experimental choices

These labels describe design character, **not a verified popularity ranking**. The catalog does not provide a comparable adoption/download measure in the search results.

| Character | Options | Why consider them |
| --- | --- | --- |
| Familiar and useful | S1, C2, P2, P4, U1, U3 | Improve day-to-day polish while keeping interactions recognisable |
| Distinctive and closely matched to Lost In | B1, H3, C1, U2, X1, X2, X4 | Photography, paper, travel motifs and tangible transitions connect to the second animation |
| More dramatic showcase options | H2, S2, S3, S5 | Stronger homepage presence; choose one focal sequence |
| Experimental or weaker fit | B5, H4, H5 | Interesting to preview, but potentially too decorative for this product |

The strongest result will come from a coherent selection, not the greatest number of effects.

## 10. Three coherent packages you can choose

### Package A — Keep what I like, make it richer — my recommendation

**B1 + H1 + S1 + S4 + C1 + C2 + C5 + P1/P2 + P4 + U1 + X2.**

Preserves the current homepage composition and all working layouts. The destination photograph makes the canvas attractive; cards remain solid. Small entrances, a route timeline, photo interactions and useful feedback provide the motion.

Suggested first implementation slice: **B1 + H1 + S1 + P1** on one destination, before applying the rest.

- [ ] Choose Package A
- [ ] Choose Package A with changes: ______________________

### Package B — Cinematic travel editorial

**B1 + H2 + S1 + one of S2/S3 + C2 + P1/P2 + X1.**

The closest bold extension of the second animation: a strong photographic hero and a connected destination-to-workspace handoff. Requires a larger hero change and more careful phone/performance testing.

- [ ] Choose Package B
- [ ] Choose Package B with changes: ______________________

### Package C — Playful travel scrapbook

**B1 or B4 + H3 + S1 + C1 + C5 + U2 + X2 + X3.**

Leans into photos, paper, tickets and the flip-board motif. Warm and social. Use decorative travel motifs sparingly so the app still feels organised.

- [ ] Choose Package C
- [ ] Choose Package C with changes: ______________________

## 11. What I would leave out

- A second opening film. The destination flip is already the main opening moment.
- Glass/transparent working cards over busy photographs.
- Pointer-following glows, strong neon, text scrambling or constantly changing typefaces.
- Blur-based text entrances, especially given your sharpness requirement.
- Automatic sound, continuous seconds flipping and confetti on ordinary actions.
- Multiple overlapping carousels, cloud shaders and particle systems.
- Long pinned sequences on the planning, money or documents pages.
- Auto-opening dialogs on every visit, or nearby-attraction pop-ups that repeatedly interrupt the map.
- Marketplace demo photographs in the finished product. We need appropriate image permissions and actual destination/group imagery.
- Replacing map/data/auth functionality just to match a component demo.

These are recommendations; you can still choose a bolder effect if you particularly like it.

## 12. Source and implementation status

**Already in the local website:** the destination flip, current postcard homepage, custom destination landmark wallpaper, scroll entrances, opaque cards and the adapted **Background Gradient Animation by designali-in, demo 2068**.

**New research in this document:** 21st.dev catalog candidates and proposed applications. I searched 18 categories through the official MCP, checked selected public component pages and inspected our current picker screenshot and source. No new component code was retrieved, installed or deployed during this research pass.

The previous background adaptation remains the only newly sourced 21st.dev component already integrated. Choosing another option means an implementation step after your selection; the shortlist is not a claim that every candidate has passed code, accessibility or performance review.

For selected components we will check the actual source, licence and dependencies, adapt them to existing tokens and data flows, and verify keyboard/touch, reduced motion, phone layouts, image sharpness, frame consistency and fallbacks. Effort labels above are estimates until then.

Selected source details verified on their public pages:

- [Hero Carousel](https://21st.dev/@crafterui/components/hero-carousel): photographic filmstrip and colour changes tied to the selected image.
- [Morphing Dialog](https://21st.dev/@patrick-xin/components/morphing-dialog): MIT declaration; listed dependencies include Motion, Base UI and Lucide.
- [Parallax Image](https://21st.dev/@pulkitxm/components/parallax-image): MIT declaration; listed dependency includes Framer Motion.
- [Photo Deck](https://21st.dev/@sajad/components/photo-deck): photo-print interaction and explicit use of supplied photos/captions.
- [Shader Sky](https://21st.dev/@radiumcoders/components/shader-sky): WebGL sky with configurable motion and colours; not automatically a local-time/weather engine.

**Current account check:** one of two daily free component-code retrievals remained when checked on 1 December 2026. Catalog searches did not consume that remaining retrieval. No upgrade or paid generation was used. This is a point-in-time quota, not a permanent limit.

Research provenance: [ui-choice-research-2026-12-01.json](ui-choice-research-2026-12-01.json). Contains catalog names, IDs and links so the eventual implementation uses the exact selected item.

## 13. Your final selection

- [ ] Keep the current website layout and typography.
- [ ] Keep the destination flip as the only opening animation.
- [ ] Choose Package A.
- [ ] Choose Package B.
- [ ] Choose Package C.
- [ ] Use my individual selections instead.

**Background:** ________________________________________

**Hero:** ______________________________________________

**Scroll effects:** _____________________________________

**Photo/card interactions:** ______________________________

**Pop-ups and feedback:** ________________________________

**Smaller UI details:** __________________________________

**Signature Lost In ideas:** ______________________________

**Things I definitely do not want:** _______________________

**Anything else I found:** ________________________________

**Motion intensity:** [ ] Subtle throughout · [ ] Moderate, with one bold moment · [ ] Bold homepage, quiet workspace

My suggested intensity is **bold photography, moderate homepage motion, quiet workspace motion**.



## Accepted direction and implementation

User selected B2/B3, H2/H5, S2/S3/S5, C1/C3, P1/P5, U6 and the recommended supporting controls. Subsequent requirements: moderately detailed animated destination wallpaper; seasonal/cultural palettes; clear opaque UI; keep the current website identity and second flip animation. Implementation and source decisions are recorded in [WEBSITE_REWORK.md](WEBSITE_REWORK.md).

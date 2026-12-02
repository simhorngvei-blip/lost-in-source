# Website references

## Complete overhaul — 1 December 2026

The latest user brief asks for a complete visual overhaul. The implemented direction is a photo-led travel journal: a new public homepage, photographic trip library, destination cover with actual crew, and distinct task layouts across all eight workspace pages. Tokyo now uses blue-grey and ink, replacing the earlier indigo direction below. The original opening is retained as a secondary journey. New Tokyo and Giza photographs have verified Wikimedia Commons licences; exact sources are in `web/public/PHOTO_CREDITS.md`.

Review captures are at `D:/Hybrid AI/output/lost-in-overhaul-2026-12-01/`. These show the rendered product at 1440, 768 and 390 px. No supplied Figma reference or approved screenshot baseline exists for this overhaul.

## Earlier opening and integration references

The user's existing Lost In opening is the primary reference: `../../design/lost-in/journey/index.html` in the development workspace. Doorway, friends, dart, plane and destination selection are preserved in the web application. Original source files remain unchanged. Runtime copies are in `web/public/intro`.

The requested direction is playful, social and led by trip photos. User-uploaded photos appear in the overview and shared album; production trips start empty. Destination landmarks are original SVG illustrations. Tokyo uses indigo city lights, Egypt sandstone pyramids, coastal destinations green, alpine destinations slate and other cities a warm plum palette. All workspace, map controls and Essentials surfaces consume the same tokens.

No Figma file or node was supplied. The Figma design-to-code skill was read, but no Figma extraction was claimed or performed. 21st.dev's Snow Flakes component, by designali-in, was retrieved through its official MCP and adapted into a bounded seasonal layer. Visible attribution links to https://21st.dev/@designali-in/components/snow-flakes . Marketplace preview media was not copied.

Existing destination photographs and place data retain credits in `web/public/PHOTO_CREDITS.md`. DM Sans and DM Serif Display are served by Google Fonts with system fallbacks. Browser review widths: 1440, 768 and 390 px.


## 2026-12-01 ? full-screen destination wallpaper and intro correction

References for this pass are the user's Tokyo city lights/full-screen wallpaper brief and the attached intro clipping/blurry-character screenshots. New destination SVG artwork is original code. Existing HD Ari source cels were copied from output/motion-qa/assets into the runtime intro assets. No new marketplace media or Figma extraction.

Detailed evidence and limitations: [DESTINATION_ATMOSPHERE_QA.md](DESTINATION_ATMOSPHERE_QA.md).


## 2026-12-01 ? flip-only opening and primary 21st.dev source
User removed the first friends/dart intro and retained the destination flip animation. Enter the picker directly; no first-film markup, replay control, preloads or film scripts are loaded. Existing retired source assets are retained unused; shared cinema.js supplies the existing plane transition.

21st.dev is the primary UI/UX reference source for subsequent design work. Selected and actually adapted in this pass: Background Gradient Animation by designali-in (official MCP demo 2068), https://21st.dev/@designali-in/components/background-gradient-animation . Five radial colour fields underpin the full-screen destination wallpaper at 18% layer opacity and 55?80 second motion cycles; original landmark art remains at 32%. Solid cards and font metrics are preserved. No new dependencies, paid generation or deployment.


## Website rework - 2 December 2026

See [WEBSITE_REWORK.md](WEBSITE_REWORK.md) for the implemented selected direction, exact 21st.dev sources and licensing decision; [REWORK_QA.md](REWORK_QA.md) records desktop/mobile interaction checks, performance corrections, audit exceptions and test limits. No deployment or new package installation.

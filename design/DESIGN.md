# Lost In website system

Art direction: Taste Skill editorial-greeting, seed 1518712908. A playful, social travel journal led by destination photography and the group's own moments. The tinted frame, paper working surface and editorial headings share a consistent rhythm. Large destination covers are an intentional adaptation to the user's photo-led travel brief.

Core tokens: ground, paper, ink, muted, accent, soft and scene. `web/src/domain.ts` owns palette selection: Tokyo uses cool blue-grey and ink; desert destinations use sandstone; European destinations use olive and stone. `web/src/style.css` provides base components and `web/src/journal.css` owns the new layouts. Main type is DM Sans, display type DM Serif Display; monetary amounts use exact minor units. Resting panels use quiet borders; shadows are reserved for overlays. No new UI runtime library was added.

Desktop uses a navigation rail and fluid workspace. Phone uses a labelled menu, stacked sections, native dialogs and full-width forms. Escape closes the mobile menu and returns focus. Photos open in a full-size viewer with previous/next and download controls. Itinerary dates filter the published schedule. There are no seeded friends, fake balances, sample bookings or fake AI responses in production.

The public homepage, signed-in trip library and eight workspace pages share this system. Reviewed destination photos match both destination and country; unsupported places retain original landmark artwork. Photo credits remain visible. The original opening animation remains available from the homepage. Seasonal CSS particles are illustrative, not live weather, and respect reduced-motion and the effects-off switch.

All actions connect to Auth, Firestore, protected media or local browser storage. Empty, loading, permission and provider-unavailable states are explicit. Private documents use a non-extractable AES-GCM key in IndexedDB. Cloud planning uses only author-approved, organiser-reviewed chat messages, with a conservative sensitive-pattern preflight. This pattern check cannot guarantee arbitrary text contains no personal information.


## 2026-12-01 ? full-screen destination wallpaper and intro correction

DestinationScene is a fixed, pointer-transparent wallpaper directly under the workspace/offline root. Tinted translucent application surfaces replace the opaque white workspace canvas. The sky follows destination coordinates and current instant. Production has no theme/effects toggle. DM Sans working typography is identical across destinations and phases; established wordmark retains display serif. User-directed illustrated sky gradients override the default gradient restriction.

Detailed evidence and limitations: [DESTINATION_ATMOSPHERE_QA.md](DESTINATION_ATMOSPHERE_QA.md).

Readability correction requested by the user: cards and navigation are now fully opaque. Only the full-screen wallpaper remains atmospheric; artwork opacity is 32%. This supersedes the translucent-card direction above. Night panel background is #2b4559, text #f1f4f5; navigation #21384a. Typography metrics are unchanged.


## 2026-12-01 ? flip-only opening and primary 21st.dev source
User removed the first friends/dart intro and retained the destination flip animation. Enter the picker directly; no first-film markup, replay control, preloads or film scripts are loaded. Existing retired source assets are retained unused; shared cinema.js supplies the existing plane transition.

21st.dev is the primary UI/UX reference source for subsequent design work. Selected and actually adapted in this pass: Background Gradient Animation by designali-in (official MCP demo 2068), https://21st.dev/@designali-in/components/background-gradient-animation . Five radial colour fields underpin the full-screen destination wallpaper at 18% layer opacity and 55?80 second motion cycles; original landmark art remains at 32%. Solid cards and font metrics are preserved. No new dependencies, paid generation or deployment.


## Website rework - 2 December 2026

See [WEBSITE_REWORK.md](WEBSITE_REWORK.md) for the implemented selected direction, exact 21st.dev sources and licensing decision; [REWORK_QA.md](REWORK_QA.md) records desktop/mobile interaction checks, performance corrections, audit exceptions and test limits. No deployment or new package installation.

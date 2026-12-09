---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/components/PlaceCard.tsx","src/components/SettingsDrawer.tsx"]
---

# Surface brief: the feed (phone and desktop)

Scope: the whole app UI (feed cards, map column, top controls, settings drawer, search, states). Mode: Experience; the rooms lead.
Audience and job: someone out walking, deciding where to eat in the next half hour; secondarily planning ahead on desktop.
Constraints: keep the layout (full-screen flush collages, sideways paging, map beside/behind, drawer, search); no Scone branding in the UI. Google photo credits visible (required).
Client brief: .impeccable/creative-brief.md (approved 4 Dec 2026).

## Direction contract

THESIS: Scone is a street utility: a phone tool used outdoors, beside the map it hands off to. It should feel like it belongs on the phone, not like a designed artefact; the room photos carry the character. It refuses the second-order "tasteful" look (warm near-black, cream ink, editorial type) as much as the generic one.

OWN-WORLD: Apple utility. Scone sits beside Maps and hands off to it, so it uses the platform's own idiom. Neutral greys so the rooms keep their true colour; light by day, dark at night, following the phone's appearance setting. One tint (system blue, #007aff / #0a84ff) for everything tappable and for the selected pin; names and notes stay in the label colour. Filled controls with rounded corners; controls floating over the map sit on a translucent blurred material (a motivated blur: the platform's way of layering controls over a map, never on photos). Hairline separators. Settings is a bottom sheet with a grabber on phones (a centred form sheet wider), grouped rounded cells, a native-style switch and round slider thumbs. The phone's own typeface (system-ui); names semibold. Controls at least 44px; sentence-case labels. The map follows light and dark; the awning logo stays as the app icon.

STORY: The visitor sees a room, reads one honest entry (name, then kind, stars, reviews, street) and taps the name or street to open the place in Google Maps. Short notebook-note voice: "Empty street. Try the next one over."

FIRST VIEWPORT: Phone: the map fills the top half (search box on it, gear top-right, locate button bottom-right, search this area bottom-centre); restaurants fill the bottom half and swipe sideways, one per swipe; the card in view lights its pin and the map follows it. Each card: collage, then a solid ground block with a 1px top rule: the name in Host Grotesk (20px phone, 24px desktop), one notes line (kind muted, stars, reviews, price, street), credits small and muted. Name and street link to Google Maps and underline plainly on hover. Extra photos are reached via the page dots on phones (sideways swipes move between restaurants). Desktop: map column at left with search box; vertical feed snapping one restaurant at a time. Pins: Google's classic pins in ink, inverted and larger when active. The one blue in the app is the familiar you-are-here dot (client request). The map keeps Google's stock dark style by client choice.

FORM: client-pinned from discovery and concept round (concept A "Directory entry"), then revised by the client: one name face, smaller, regular casing (all caps tried and dropped), dark at all times. seed: none (pinned) — client chose "A: Directory entry" and "Tone them down" after answering "The wanderer", "Discovery", "Quiet, beautiful, simple", "Both, by time", "The handmade honesty", "Short notebook notes"; revision: "use one [typeface], and make it smaller. use a font similar to tiempos ... let's use dark background with light font at all times"; then "use regular casing for the title, not all caps"; then "use font color for accent (underline and buttons) not blue. leave the map as is. remove the concept of pin colors. move List and Map and Search to the bottom of the screen on mobile."; then regular weight (400) for names; "remove color next to restaurant type"; "go back to map pins not squares"; then "do normal underline for hover state of restaurant name. clicking it should take you to google map link. same with clicking address. we can remove Open in Map button. remove 'photos: ...' credit line. Move Search and Map to where Open in Map was now that it's gone, on mobile."; "keep photo credits since they are required"; names in the same sans as the notes; free fonts only, Host Grotesk chosen; vertical snapping like the carousel; "add the blue dot to locate me ... make the map visible in the top half of the screen ... restaurants on the bottom half and you can swipe through them" (sideways). Then revised again (8 Dec 2026) to "Street utility" after a review against LLM UI smells: the warm dark editorial look read as the second-order tasteful-AI trap; the client chose to match the medium (outdoor phone use, Google Maps hand-off, true photo colour) instead. Host Grotesk and "dark at all times" are retired. Then (8 Dec 2026) from outlined rectangles to the Apple utility idiom, because 1px ink borders and square corners still read as an indie-hacker style choice rather than the medium's own language.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

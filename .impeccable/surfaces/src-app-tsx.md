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

THESIS: Scone is a wanderer's hand-kept directory of rooms. Each place is an honest directory entry under its photo, not an app card with an overlay; it refuses the dark-gradient-over-photo card with pill buttons.

OWN-WORLD: Near-black ground (#151412) with light warm ink (#ece8df) at all times. No accent colour: actions, links and underlines use the text colour itself. One-pixel ink rules and outlined rectangular buttons; no radius, gradient, blur or shadow. The kind of place is a muted word in the notes line; no colour markers. One typeface for everything: Host Grotesk (free, self-hosted), names a step larger than the notes, regular weight and casing.

STORY: The visitor sees a room, reads one honest entry (name, then kind, stars, reviews, street) and taps the name or street to open the place in Google Maps. Short notebook-note voice: "Empty street. Try the next one over."

FIRST VIEWPORT: Phone: the map fills the top half (search box on it, gear top-right, locate button bottom-right, search this area bottom-centre); restaurants fill the bottom half and swipe sideways, one per swipe; the card in view lights its pin and the map follows it. Each card: collage, then a solid ground block with a 1px top rule: the name in Host Grotesk (20px phone, 24px desktop), one notes line (kind muted, stars, reviews, price, street), credits small and muted. Name and street link to Google Maps and underline plainly on hover. Extra photos are reached via the page dots on phones (sideways swipes move between restaurants). Desktop: map column at left with search box; vertical feed snapping one restaurant at a time. Pins: Google's classic pins in ink, inverted and larger when active. The one blue in the app is the familiar you-are-here dot (client request). The map keeps Google's stock dark style by client choice.

FORM: client-pinned from discovery and concept round (concept A "Directory entry"), then revised by the client: one name face, smaller, regular casing (all caps tried and dropped), dark at all times. seed: none (pinned) — client chose "A: Directory entry" and "Tone them down" after answering "The wanderer", "Discovery", "Quiet, beautiful, simple", "Both, by time", "The handmade honesty", "Short notebook notes"; revision: "use one [typeface], and make it smaller. use a font similar to tiempos ... let's use dark background with light font at all times"; then "use regular casing for the title, not all caps"; then "use font color for accent (underline and buttons) not blue. leave the map as is. remove the concept of pin colors. move List and Map and Search to the bottom of the screen on mobile."; then regular weight (400) for names; "remove color next to restaurant type"; "go back to map pins not squares"; then "do normal underline for hover state of restaurant name. clicking it should take you to google map link. same with clicking address. we can remove Open in Map button. remove 'photos: ...' credit line. Move Search and Map to where Open in Map was now that it's gone, on mobile."; "keep photo credits since they are required"; names in the same sans as the notes; free fonts only, Host Grotesk chosen; vertical snapping like the carousel; "add the blue dot to locate me ... make the map visible in the top half of the screen ... restaurants on the bottom half and you can swipe through them" (sideways).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

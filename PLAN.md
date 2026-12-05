# Scone — build plan for Claude Code

2026-12-04 · Nathan

Source: https://claude.ai/artifact/1j9zR9puRc9ttMNETcykka

## Overview

Scone is a web app for picking a restaurant by how the room feels. Each place shows as a collage of interior and atmosphere photos, with its rating, review count and location beside it. Food photos are left out.

**Core loop:** open the app → see good-but-not-overrun restaurants in an area → judge each one by its room in a second or two → open the promising ones in Google Maps to save them or learn more.

**Who it's for:** to start, the builder (on phone and desktop). Later, the public.

## Decisions so far

| Topic | Decision |
|---|---|
| Default area | Palermo, Sicily (centre around Quattro Canti, about 38.1157, 13.3613). Results show on first load, with no prompt. |
| Default filters | Rating 4.0 and up; 100 to 3,000 reviews |
| Filter controls | Adjustable, but tucked into a settings drawer. Not a primary control. |
| Photo layout | Flush collage: images edge to edge, no gaps or borders. No slideshow. Scrolling within a place is optional. |
| Devices | Phone ("where now?") and desktop (planning ahead), both first-class |
| Hosting | Netlify (static frontend plus Netlify Functions) |
| Out of scope for now | 3D walkthroughs, ambient sound |
| Audience | Personal first, public later. Build so going public doesn't need a rewrite. |

**Open questions**

- [x] Final name — Decided: Scone.
- [x] Search by a typed place name, by panning the map, or both? Decided: both, typed search and map panning.
- [x] Where saved places live? Decided: no saving in the app. Each place links out to Google Maps, where people save it and see details.

## Google Places API: constraints and workarounds

The Places API (New) has no "Vibe" photo filter, so the app labels photos itself.

| Constraint | Workaround |
|---|---|
| At most 10 photos per place, unlabelled ([docs](https://developers.google.com/maps/documentation/places/web-service/place-photos)) | Label each photo with a vision model as one of: interior, exterior, people, food, drink, menu, other. Show only interior, exterior and people. |
| Many of the 10 photos may be food | Rank places by their count of vibe photos. Places with 0 vibe photos drop to the bottom or go into a "no vibe photos" bucket. |
| Nearby Search returns at most 20 places per call ([docs](https://developers.google.com/maps/documentation/places/web-service/nearby-search)) | Tile the visible map into a grid of smaller circles and merge results by place ID. Text Search supports page tokens as an alternative ([reference](https://developers.google.com/maps/documentation/places/web-service/reference/rest/v1/places/searchText)). |
| No server-side filter on review count | Filter on `rating` and `userRatingCount` after the response. Text Search's `minRating` can cut results up front. |
| Caching limits: place IDs can be cached; most other content can't, or only briefly ([terms](https://cloud.google.com/maps-platform/terms/maps-service-terms)) | Don't store photos. Fetch them at display time through the photo media endpoint. Treat stored photo labels as a risk to resolve before going public. |
| Billing is per field: rating and review count fall in a higher-priced tier | Request a tight field mask: `id, displayName, location, rating, userRatingCount, photos, googleMapsUri, priceLevel, primaryType` |
| Scraping Google Maps would expose the real Vibe tab | Not used. It breaks Google's terms and is brittle. |

Sources checked 4 Dec 2026. Re-confirm field names and limits against the live docs before building.

## Architecture

The app is a static React frontend plus three Netlify Functions. The functions hold the Google and Anthropic keys and do the photo labelling. The browser asks for places, then photo URLs and labels; only the functions talk to Google and Claude.

**Stack**

- Vite + React + TypeScript; Tailwind for styling
- Google Maps JavaScript API for the map, with a browser key restricted to the site's domain
- Netlify Functions (TypeScript) for `/api/search`, `/api/photo` and `/api/classify`
- Claude Haiku 5.5 (`claude-haiku-5-5`) for photo labels, via the Anthropic SDK
- Netlify Blobs for a short-lived label cache; localStorage for filter settings

**Request flow**

1. The map's visible bounds go to `/api/search`. It tiles the area into circles, runs Nearby Search (type `restaurant`) per tile, merges by place ID, and drops places outside 4.0+ and 100–3,000 reviews.
2. The feed renders places in order, lazily, as they scroll into view.
3. For each visible place, `/api/classify` fetches its 10 photos at about 400 px wide and sends them to Claude in one call. It returns one label per photo as JSON and caches the result by place ID.
4. `/api/photo` turns each vibe photo's resource name into a short-lived image URL (`skipHttpRedirect=true`), so the API key never reaches the browser.
5. Places are re-ranked by vibe-photo count as labels arrive. The collage shows only interior, exterior and people photos.

## UX spec

Each restaurant is one flush photo collage with a thin info overlay. The goal is a read on the room within a second or two, with no clicks.

**Collage rules**

- No gaps, borders or rounded corners between images. Every image uses `object-fit: cover`.
- Layout follows the vibe-photo count: 1 = full bleed; 2 = side by side; 3 = one large plus two stacked; 4 = 2×2; 5–6 = one hero plus a grid. Show at most 6.
- Prefer interior shots for the hero slot, then people, then exterior.
- No slideshow, no auto-advance, no Ken Burns effect.
- Before labels arrive, show neutral blurred placeholders, never unlabelled photos (which could be food).

**Info overlay** (bottom edge, gradient behind it for legibility)

- Name, rating (★ 4.6), review count (1,240), neighbourhood or distance, price level if present
- One action: Open in Google Maps, where people save the place and see details (`googleMapsUri`)
- Small info icon showing the photo credits Google requires (`authorAttributions`)

**Phone**

- One place per screen, vertical scroll with snap between places
- Map behind a floating toggle; tapping a pin jumps to that place's collage

**Desktop**

- Split view: map on the left (about 40%), collage feed on the right
- Hovering a collage highlights its pin; clicking a pin scrolls to its collage
- Panning the map refreshes the feed after a short debounce, with a "Search this area" button as fallback

**Settings drawer** (gear icon, out of the way)

- Minimum rating: slider, 3.5–5.0, default 4.0
- Review count: range slider, default 100–3,000
- Toggle: show places with no vibe photos (off by default)
- Reset to defaults; settings persist in localStorage

**States:** skeleton collages while loading; an empty state that suggests widening the area or loosening filters; a plain error message if a function fails.

## Build phases

Each phase ends with a check that must pass before moving on.

1. **Scaffold and deploy.** Vite + React + TS + Tailwind, Netlify config, env vars (`GOOGLE_PLACES_KEY`, `GOOGLE_MAPS_BROWSER_KEY`, `ANTHROPIC_API_KEY`), a stub `/api/health` function.
   - Done when: `netlify dev` runs locally and a deploy preview loads.
2. **Search.** `/api/search` takes bounds, tiles them, calls Nearby Search with the field mask, merges by ID, applies the default filters. Then the map and a plain list.
   - Done when: Palermo loads on first visit and every listed place has rating ≥ 4.0 and 100–3,000 reviews. A unit test covers the filter and the merge.
3. **Photos and labels.** `/api/photo` and `/api/classify`, the Claude prompt with a fixed JSON schema, the Blobs cache with a TTL.
   - Done when: a hand-checked sample of 10 Palermo places shows no food photos in any collage. Log label counts per place.
4. **Collage UI.** The layouts, overlay, Open in Maps link, phone and desktop views, map–feed linking.
   - Done when: it looks right at 390 px and 1440 px wide, scroll snaps on phone, and pins and collages stay in sync.
5. **Settings and polish.** The drawer, persistence, loading/empty/error states, attribution, a basic rate limit on the functions.
   - Done when: changing filters updates the feed without a reload, and the settings survive a refresh.

After phase 3, tune the classifier prompt on real Palermo results before investing in the UI.

## Before going public

| Risk | Why it matters | What to do |
|---|---|---|
| Google terms | Caching Places content is limited. Stored photo labels may count as derived content. | Read the current Maps Platform terms and Places policies, or ask counsel. Fallback: label on every request and keep no cache. |
| Cost | Every visitor triggers Places calls and a Claude call per place, and costs grow with traffic. | Set Google Cloud budget alerts and quotas. Track cost per session. Consider a cheaper or self-hosted classifier later. |
| Abuse | Public functions can be scripted to spend your API budget. | Rate-limit by IP, add a bot check such as Turnstile, restrict the browser key by domain. |

Not legal advice: confirm the terms reading with the current documents before launch.

## Constraints for the build

- Vite + React + TypeScript + Tailwind; Netlify Functions in TypeScript; deploy on Netlify.
- Use Places API (New) only. No scraping. Confirm field names, limits and the photo media endpoint against the live Google docs before coding against them.
- API keys stay server-side, except the Maps JS browser key, which must be domain-restricted.
- Never store photo bytes. Labels go in Netlify Blobs with a TTL.
- Default view: Palermo, Sicily; rating >= 4.0; 100-3,000 reviews.
- Label photos with `claude-haiku-5-5`, using this JSON schema per photo: `{"index": number, "label": "interior"|"exterior"|"people"|"food"|"drink"|"menu"|"other", "confidence": number}`. Collages show only interior, exterior and people.
- Work phase by phase; run each phase's "Done when" check and stop for approval before the next.

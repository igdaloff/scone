# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The builder first, later the public. The main moment is being **out and deciding now**: on a phone, nearby, choosing somewhere to eat in the next half hour. Desktop use (planning ahead) is supported and first-class, but secondary to the on-the-street decision.

## Product Purpose

Scone helps people **find hidden gems**: good, well-rated restaurants that aren't overrun, judged in a second or two by how the room feels. Each place is shown through its interior and atmosphere photos, never its food. Success is a confident pick fast, then a hand-off to Google Maps to save it or go.

## Positioning

Restaurant apps sell food photos and star counts. Scone filters for places that are good but not famous and open right now (rating 4.0+, 100–3,000 reviews, open now, by default) and shows only their rooms, labelled by a vision model, so the decision is about where you'd like to sit, not what's on the plate.

## Operating Context

- Mostly used on a phone, outdoors, one-handed, often in bright light, with a short decision window.
- Default area is Palermo, Sicily (centre near Quattro Canti); the map can be panned or a place typed in.
- Places open in Google Maps for saving and details; Scone has no accounts and saves nothing.

## Capabilities and Constraints

- Feed of full-bleed photo collages per place (1–6 room photos; most places have 1–2), swipeable to full-size photos; map linked to the feed; typed place search; settings for minimum rating, review range, open now (on by default), and showing places with no room photos.
- Data from Google Places API (New) only; photos fetched at display time, never stored; labels cached briefly. Google photo credits must be shown with each image.
- Stack: Vite + React + TypeScript + Tailwind, Netlify Functions, deployed on Netlify.
- Undecided: whether labels may be cached once public (Google terms), cost controls and bot protection before public launch.

## Brand Commitments

- The product name is **Scone**, but the app UI shows no branding: no logo or wordmark in the interface. The name may live in the browser tab title and outside the app.

## Evidence on Hand

- Real Palermo restaurant data and photos through the live APIs; no testimonials, press, or user counts exist and none should be invented.

## Product Principles

1. The room is the content: photos lead, interface recedes.
2. Decide in seconds: every screen serves a fast, confident pick on a phone.
3. Good, not famous: favour quieter, well-rated places over the obvious ones.
4. Hand off, don't hold: Google Maps does saving and details; Scone stays light.

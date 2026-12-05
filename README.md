# Scone

Pick a restaurant by how the room feels. Each place shows as a flush collage of interior and atmosphere photos (never food), with rating, review count and location. See [PLAN.md](PLAN.md) for the full spec and build phases.

Stack: Vite + React + TypeScript + Tailwind, Netlify Functions (TypeScript), Google Places API (New), Claude Haiku for photo labels.

## Setup

Requires Node 22+ and the Netlify CLI (`npm i -g netlify-cli`).

```bash
npm install
cp .env.example .env   # then fill in the keys
npm run netlify        # runs `netlify dev` at http://localhost:8888
```

`npm run dev` starts Vite alone, without the functions; use `npm run netlify` for anything that calls `/api/*`.

## Environment variables

| Name | Used by | Notes |
|---|---|---|
| `GOOGLE_PLACES_KEY` | Functions | Places API (New). Server-side only. |
| `ANTHROPIC_API_KEY` | Functions | Photo labelling with `claude-haiku-5-5`. Server-side only. |
| `GOOGLE_MAPS_BROWSER_KEY` | Browser | Maps JavaScript API. Restrict by HTTP referrer to your site's domains and `http://localhost:8888/*`. |

Locally they come from `.env`. On Netlify, set them under Site configuration → Environment variables (or `netlify env:set NAME value`).

`GET /api/health` reports whether each key is set (never the values).

## Deploy

```bash
netlify login
netlify init           # link or create the site
netlify deploy         # deploy preview
netlify deploy --prod  # production
```

Or connect the repo in the Netlify UI; `netlify.toml` already sets the build command (`npm run build`), publish dir (`dist`) and functions dir (`netlify/functions`).

## Layout

- `src/` — React app
- `netlify/functions/` — API functions, each routed under `/api/*` via its `config.path`
- `PLAN.md` — spec and build phases

import type { Config } from '@netlify/functions'
import { isValidBounds, tileBounds } from '../../shared/geo'
import { applyFilters, mergeById, LODGING_TYPES, sortPlaces } from '../../shared/places'
import { DEFAULT_FILTERS, type Bounds, type Circle, type Filters, type Place, type SearchResponse } from '../../shared/types'

const NEARBY_URL = 'https://places.googleapis.com/v1/places:searchNearby'

// Tight mask: billing is per field (see PLAN.md).
const FIELD_MASK = [
  'id',
  'displayName',
  'location',
  'rating',
  'userRatingCount',
  'photos',
  'googleMapsUri',
  'priceLevel',
  'primaryType',
  'shortFormattedAddress',
  // Same billing tier as rating; only the open/closed flag and next closing time are requested.
  'currentOpeningHours.openNow',
  'currentOpeningHours.nextCloseTime',
  // Local time zone (to show the closing time as the place's local time) and country (for the price currency).
  'utcOffsetMinutes',
  'postalAddress.regionCode',
]
  .map((f) => `places.${f}`)
  .join(',')

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function nearby(circle: Circle, key: string): Promise<Place[]> {
  const res = await fetch(NEARBY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': FIELD_MASK,
    },
    body: JSON.stringify({
      includedTypes: ['restaurant'],
      // Hotels with a dining room are tagged "restaurant" too; skip them so they don't take result slots.
      excludedPrimaryTypes: LODGING_TYPES,
      maxResultCount: 20,
      rankPreference: 'POPULARITY',
      locationRestriction: { circle },
    }),
  })
  if (!res.ok) {
    const detail = await res.text()
    console.error('Nearby Search failed', res.status, detail.slice(0, 500))
    throw new HttpError(502, `Places API error ${res.status}`)
  }
  const data = (await res.json()) as { places?: Place[] }
  return data.places ?? []
}

const clamp = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback

function parseFilters(raw: Partial<Filters> | undefined): Filters {
  const minRating = clamp(raw?.minRating, 0, 5, DEFAULT_FILTERS.minRating)
  const minReviews = clamp(raw?.minReviews, 0, 1_000_000, DEFAULT_FILTERS.minReviews)
  const maxReviews = clamp(raw?.maxReviews, minReviews, 1_000_000, DEFAULT_FILTERS.maxReviews)
  // Open now is on unless the client explicitly turns it off.
  const openNow = raw?.openNow !== false
  return { minRating, minReviews, maxReviews, openNow }
}

export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST' }, { status: 405 })

  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return Response.json({ error: 'GOOGLE_PLACES_KEY is not set' }, { status: 500 })

  let body: { bounds?: Bounds; filters?: Partial<Filters> }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 })
  }
  if (!body.bounds || !isValidBounds(body.bounds)) {
    return Response.json({ error: 'bounds {north, south, east, west} required' }, { status: 400 })
  }

  try {
    const tiles = tileBounds(body.bounds)
    const lists = await Promise.all(tiles.map((t) => nearby(t, key)))
    const merged = mergeById(lists)
    const places = sortPlaces(applyFilters(merged, parseFilters(body.filters)))
    const out: SearchResponse = { places, tiles: tiles.length, fetched: merged.length }
    return Response.json(out)
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500
    return Response.json({ error: e instanceof Error ? e.message : 'Search failed' }, { status })
  }
}

// Per-IP limit (up to 9 Places calls per request). Enforced by Netlify after deploy, not in `netlify dev`.
// Free/Personal plans allow 2 code-based rules per project, so they go on the two costly functions.
export const config: Config = {
  path: '/api/search',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

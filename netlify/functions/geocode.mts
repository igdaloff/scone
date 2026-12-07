import type { Config } from '@netlify/functions'
import { isValidBounds } from '../../shared/geo'
import type { Bounds, GeocodeResult, LatLng } from '../../shared/types'

const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText'
const FIELD_MASK = ['displayName', 'formattedAddress', 'location', 'viewport'].map((f) => `places.${f}`).join(',')
const MAX_QUERY = 200

type TextSearchPlace = {
  displayName?: { text: string }
  formattedAddress?: string
  location?: LatLng
  viewport?: { low: LatLng; high: LatLng }
}

// POST { query, bounds? } → the best match for a typed place, biased to the current map area.
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST' }, { status: 405 })
  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return Response.json({ error: 'GOOGLE_PLACES_KEY is not set' }, { status: 500 })

  let body: { query?: unknown; bounds?: Bounds }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 })
  }
  const query = typeof body.query === 'string' ? body.query.trim().slice(0, MAX_QUERY) : ''
  if (!query) return Response.json({ error: 'query required' }, { status: 400 })

  const request: Record<string, unknown> = { textQuery: query, pageSize: 1 }
  if (body.bounds && isValidBounds(body.bounds)) {
    const b = body.bounds
    request.locationBias = {
      rectangle: { low: { latitude: b.south, longitude: b.west }, high: { latitude: b.north, longitude: b.east } },
    }
  }

  const res = await fetch(TEXT_SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELD_MASK },
    body: JSON.stringify(request),
  })
  if (!res.ok) {
    console.error('Text Search failed', res.status, (await res.text()).slice(0, 500))
    return Response.json({ error: `Places API error ${res.status}` }, { status: 502 })
  }
  const place = ((await res.json()) as { places?: TextSearchPlace[] }).places?.[0]
  if (!place?.location) return Response.json({ error: `Couldn’t find “${query}”. Try a street, a neighbourhood or a city.` }, { status: 404 })

  const out: GeocodeResult = {
    name: place.displayName?.text ?? query,
    address: place.formattedAddress,
    location: place.location,
    viewport: place.viewport,
  }
  return Response.json(out)
}

export const config: Config = { path: '/api/geocode' }

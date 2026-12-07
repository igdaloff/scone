import type { Bounds, Filters, GeocodeResult, SearchResponse } from '../../shared/types'
import type { ClassifyResponse } from '../../shared/labels'
import type { Place } from '../../shared/types'

// Plain-language messages for when the network or a service lets us down. Technical details go to the console.
const OFFLINE = 'You’re offline. Check your connection, then try again.'
const NO_ANSWER = 'Couldn’t reach Scone just now. Check your connection, then try again.'
const BUSY = 'Lots of searching just now. Give it a minute, then try again.'
const TROUBLE = 'Something went wrong on our end. Try again in a moment.'

/** fetch, but a dropped connection becomes a readable message (an aborted request still throws AbortError). */
async function request(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init)
  } catch (e) {
    if (init?.signal?.aborted) throw e
    console.warn('Request failed', input, e)
    throw new Error(navigator.onLine === false ? OFFLINE : NO_ANSWER)
  }
}

async function json<T>(res: Response): Promise<T> {
  if (res.status === 429) throw new Error(BUSY)
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (res.status === 404 && data.error) throw new Error(data.error)
  if (!res.ok) {
    console.warn('Request failed', res.status, data.error)
    throw new Error(TROUBLE)
  }
  return data as T
}

export async function getConfig(): Promise<{ mapsKey: string | null }> {
  return json(await request('/api/config', { cache: 'no-store' }))
}

export async function searchPlaces(bounds: Bounds, filters: Filters, signal?: AbortSignal): Promise<SearchResponse> {
  return json(
    await request('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bounds, filters }),
      signal,
    }),
  )
}

// --- Photo labels ---------------------------------------------------------


const MAX_CONCURRENT = 4
let active = 0
const waiting: Array<() => void> = []
const inflightLabels = new Map<string, Promise<ClassifyResponse>>()

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) await new Promise<void>((r) => waiting.push(r))
  active++
  try {
    return await fn()
  } finally {
    active--
    waiting.shift()?.()
  }
}

/** Label a place's photos. Deduped per place and limited to a few requests at once. */
export function classifyPlace(place: Place): Promise<ClassifyResponse> {
  const existing = inflightLabels.get(place.id)
  if (existing) return existing
  const p = slot(async () =>
    json<ClassifyResponse>(
      await request('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placeId: place.id, photos: place.photos ?? [] }),
      }),
    ),
  ).finally(() => inflightLabels.delete(place.id))
  inflightLabels.set(place.id, p)
  return p
}

export type StreetView = { pano: string; heading: number }
const streetCache = new Map<string, Promise<StreetView | null>>()

/** Is there outdoor Street View near this place, and which way faces it? Free to ask; cached per place. Null when none or on error. */
export function streetViewFor(placeId: string, lat: number, lng: number): Promise<StreetView | null> {
  let p = streetCache.get(placeId)
  if (!p) {
    p = request(`/api/streetview?lat=${lat}&lng=${lng}`)
      .then((r) => json<{ pano: string | null; heading?: number }>(r))
      .then((d) => (d.pano && typeof d.heading === 'number' ? { pano: d.pano, heading: d.heading } : null))
      .catch(() => null)
    streetCache.set(placeId, p)
  }
  return p
}

export const streetViewSrc = (s: StreetView, w = 640, h = 640) =>
  `/api/streetview?pano=${encodeURIComponent(s.pano)}&heading=${s.heading}&w=${w}&h=${h}`

export const photoSrc = (name: string, width: number) =>
  `/api/photo?name=${encodeURIComponent(name)}&w=${width}`

export async function geocode(query: string, bounds: Bounds | null): Promise<GeocodeResult> {
  return json(
    await request('/api/geocode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, bounds }),
    }),
  )
}

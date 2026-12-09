import type { Bounds, Filters, GeocodeResult, SearchResponse } from '../../shared/types'
import type { ClassifyResponse } from '../../shared/labels'
import type { Place } from '../../shared/types'

// Plain-language messages for when the network or a service lets us down. Technical details go to the console.
const OFFLINE = 'You’re offline. Check your connection, then try again.'
const NO_ANSWER = 'Couldn’t reach Scone just now. Check your connection, then try again.'
const BUSY = 'Lots of searching just now. Give it a minute, then try again.'
export const TROUBLE = 'Something went wrong on our end. Try again in a moment.'

/** An error whose message is written for the person using Scone, safe to show as is. */
export class UserFacingError extends Error {}

/** What to show for a failure: our plain-language message, or a general one (the details go to the console). */
export function userMessage(e: unknown): string {
  if (e instanceof UserFacingError) return e.message
  console.error(e)
  return TROUBLE
}

/** fetch, but a dropped connection becomes a readable message (an aborted request still throws AbortError). */
async function request(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init)
  } catch (e) {
    if (init?.signal?.aborted) throw e
    console.warn('Request failed', input, e)
    throw new UserFacingError(navigator.onLine === false ? OFFLINE : NO_ANSWER)
  }
}

async function json<T>(res: Response): Promise<T> {
  if (res.status === 429) throw new UserFacingError(BUSY)
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (res.status === 404 && data.error) throw new UserFacingError(data.error)
  if (!res.ok) {
    console.warn('Request failed', res.status, data.error)
    throw new UserFacingError(TROUBLE)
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

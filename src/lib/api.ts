import type { Bounds, Filters, GeocodeResult, SearchResponse } from '../../shared/types'
import type { ClassifyResponse } from '../../shared/labels'
import type { Place } from '../../shared/types'

async function json<T>(res: Response): Promise<T> {
  if (res.status === 429) throw new Error('Too many requests. Wait a minute and try again.')
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`)
  return data as T
}

export async function getConfig(): Promise<{ mapsKey: string | null }> {
  return json(await fetch('/api/config', { cache: 'no-store' }))
}

export async function searchPlaces(bounds: Bounds, filters: Filters, signal?: AbortSignal): Promise<SearchResponse> {
  return json(
    await fetch('/api/search', {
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
      await fetch('/api/classify', {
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
    await fetch('/api/geocode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, bounds }),
    }),
  )
}

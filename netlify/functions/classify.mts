import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import type { Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { LABELS, isVibe, type ClassifyResponse, type PhotoLabel } from '../../shared/labels'
import { isPhotoName } from '../../shared/photoName'
import type { PlacePhoto } from '../../shared/types'
import { photoUri } from '../lib/google'

const MODEL = 'claude-haiku-5-5'
const PHOTO_WIDTH = 400
const MAX_PHOTOS = 10
/** Labels are derived from Places photos, so keep them only briefly (see PLAN.md "Before going public"). */
const CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000

const SYSTEM = `You label restaurant photos so an app can show diners what the room feels like, never the food.

Give each photo exactly one label:
- interior: the inside of the venue: dining room, tables, bar counter, decor, lighting. The space itself is the main subject.
- exterior: the outside: facade, entrance, sign, terrace or street seating seen as a place.
- people: diners or staff where the atmosphere of the room comes across (a busy room, a group at a table). Not close-ups of someone holding food or a drink.
- food: any dish, plate, ingredient or food close-up, including a table covered with dishes, and people photographed mainly with their food.
- drink: drinks as the main subject: cocktails, wine glasses, coffee.
- menu: menus, price lists, boards with text, receipts.
- other: anything else: logos, maps, screenshots, unrelated scenes, unclear images.

When a photo mixes room and food, pick food if the food is the clearest subject. When unsure, prefer food, drink or other over interior, people or exterior, and lower the confidence. Confidence is 0 to 1.`

const ResultSchema = z.object({
  photos: z.array(
    z.object({
      index: z.number().int(),
      label: z.enum(LABELS),
      confidence: z.number(),
    }),
  ),
})

type CacheEntry = { photosHash: string; labels: PhotoLabel[]; expiresAt: number }

/** Photo names change every request, but order and size/author are stable; fingerprint those. */
function photosHash(photos: PlacePhoto[]): string {
  const fp = photos.map((p) => `${p.widthPx}x${p.heightPx}|${(p.authorAttributions ?? []).map((a) => a.uri ?? '').join(',')}`)
  return createHash('sha256').update(fp.join('\n')).digest('hex')
}

async function loadImage(name: string, key: string) {
  const uri = await photoUri(name, PHOTO_WIDTH, key)
  const res = await fetch(uri)
  if (!res.ok) throw new Error(`Image fetch ${res.status}`)
  const type = (res.headers.get('content-type') ?? 'image/jpeg').split(';')[0]
  const mediaType = (['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type) ? type : 'image/jpeg') as
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp'
    | 'image/gif'
  // Bytes live only in memory for this request; never stored.
  return { mediaType, data: Buffer.from(await res.arrayBuffer()).toString('base64') }
}

async function classify(photos: PlacePhoto[], key: string): Promise<PhotoLabel[]> {
  const images = await Promise.all(photos.map((p) => loadImage(p.name, key).catch(() => null)))

  const content: Anthropic.ContentBlockParam[] = []
  images.forEach((img, index) => {
    if (!img) return
    content.push({ type: 'text', text: `Photo ${index}:` })
    content.push({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.data } })
  })
  content.push({ type: 'text', text: 'Label every photo above. Use the photo numbers as index.' })

  const client = new Anthropic()
  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: 'low', format: zodOutputFormat(ResultSchema) },
    system: SYSTEM,
    messages: [{ role: 'user', content }],
  })
  if (response.stop_reason === 'refusal') throw new Error('Classifier refused')
  const parsed = response.parsed_output
  if (!parsed) throw new Error(`Classifier returned no parsable output (stop: ${response.stop_reason})`)

  // One label per photo. Missing, failed or duplicate entries fall back to "other" (hidden).
  const byIndex = new Map(parsed.photos.map((p) => [p.index, p]))
  return photos.map((_, index) => {
    const p = images[index] ? byIndex.get(index) : undefined
    return p
      ? { index, label: p.label, confidence: Math.min(1, Math.max(0, p.confidence)) }
      : { index, label: 'other' as const, confidence: 0 }
  })
}

function logCounts(placeId: string, labels: PhotoLabel[], cached: boolean) {
  const counts: Record<string, number> = {}
  for (const l of labels) counts[l.label] = (counts[l.label] ?? 0) + 1
  const vibe = labels.filter(isVibe).length
  console.log(`[classify] ${placeId} ${cached ? 'cache' : 'fresh'} vibe=${vibe}/${labels.length} ${JSON.stringify(counts)}`)
}

export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Use POST' }, { status: 405 })
  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return Response.json({ error: 'GOOGLE_PLACES_KEY is not set' }, { status: 500 })

  let body: { placeId?: string; photos?: PlacePhoto[] }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 })
  }
  const { placeId } = body
  const photos = (body.photos ?? []).slice(0, MAX_PHOTOS)
  if (typeof placeId !== 'string' || !/^[A-Za-z0-9_-]+$/.test(placeId)) {
    return Response.json({ error: 'placeId required' }, { status: 400 })
  }
  if (!photos.every((p) => isPhotoName(p?.name, placeId))) {
    return Response.json({ error: 'photos must be this place’s photo resources' }, { status: 400 })
  }
  if (photos.length === 0) return Response.json({ labels: [], cached: false } satisfies ClassifyResponse)

  const store = getStore('labels')
  const hash = photosHash(photos)
  try {
    const hit = (await store.get(placeId, { type: 'json' })) as CacheEntry | null
    if (hit && hit.photosHash === hash && hit.expiresAt > Date.now()) {
      logCounts(placeId, hit.labels, true)
      return Response.json({ labels: hit.labels, cached: true } satisfies ClassifyResponse)
    }
  } catch (e) {
    console.warn('label cache read failed', e)
  }

  try {
    const labels = await classify(photos, key)
    logCounts(placeId, labels, false)
    const entry: CacheEntry = { photosHash: hash, labels, expiresAt: Date.now() + CACHE_TTL_MS }
    await store.setJSON(placeId, entry).catch((e) => console.warn('label cache write failed', e))
    return Response.json({ labels, cached: false } satisfies ClassifyResponse)
  } catch (e) {
    console.error('classify failed', placeId, e)
    const message = e instanceof Anthropic.APIError ? `Claude API error ${e.status}` : 'Classification failed'
    return Response.json({ error: message }, { status: 502 })
  }
}

// Per-IP limit (10 photo fetches + 1 Claude call per request). Enforced by Netlify after deploy, not in `netlify dev`.
// Free/Personal plans allow 2 code-based rules per project, so they go on the two costly functions.
export const config: Config = {
  path: '/api/classify',
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

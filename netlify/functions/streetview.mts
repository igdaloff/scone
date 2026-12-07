import type { Config } from '@netlify/functions'

// GET /api/streetview?lat=..&lng=..              → { pano, heading } or { pano: null } (free metadata check)
// GET /api/streetview?pano=..&heading=..&w=&h=   → the Street View image, aimed at the place (billed per image)
// Proxied so the key stays server-side. Nothing is stored; the browser keeps images only briefly.

const BASE = 'https://maps.googleapis.com/maps/api/streetview'
/** Street View Static's largest size without a premium plan. */
const MAX_PX = 640

type Meta = { status: string; pano_id?: string; location?: { lat: number; lng: number } }

/** Compass bearing in degrees from a to b, so the camera faces the restaurant from where the panorama was taken. */
function bearing(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const Δλ = toRad(b.lng - a.lng)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360)
}

const num = (v: string | null, lo: number, hi: number) => {
  const n = Number(v)
  return v !== null && v !== '' && Number.isFinite(n) && n >= lo && n <= hi ? n : null
}

export default async (req: Request) => {
  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return Response.json({ error: 'GOOGLE_PLACES_KEY is not set' }, { status: 500 })
  const q = new URL(req.url).searchParams

  // Image: a known panorama and heading.
  const pano = q.get('pano')
  if (pano !== null) {
    const heading = num(q.get('heading'), 0, 360)
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(pano) || heading === null) {
      return Response.json({ error: 'pano and heading required' }, { status: 400 })
    }
    const w = Math.round(num(q.get('w'), 100, MAX_PX) ?? MAX_PX)
    const h = Math.round(num(q.get('h'), 100, MAX_PX) ?? MAX_PX)
    const url = `${BASE}?size=${w}x${h}&pano=${pano}&heading=${heading}&pitch=0&fov=100&return_error_code=true&key=${key}`
    const res = await fetch(url)
    if (!res.ok || !res.body) {
      console.error('Street View image failed', res.status)
      return Response.json({ error: 'Street View unavailable' }, { status: 502 })
    }
    return new Response(res.body, {
      headers: { 'Content-Type': res.headers.get('content-type') ?? 'image/jpeg', 'Cache-Control': 'private, max-age=600' },
    })
  }

  // Metadata: is there outdoor coverage near the place, and which way should the camera face?
  const lat = num(q.get('lat'), -90, 90)
  const lng = num(q.get('lng'), -180, 180)
  if (lat === null || lng === null) return Response.json({ error: 'lat and lng required' }, { status: 400 })
  const res = await fetch(`${BASE}/metadata?location=${lat},${lng}&radius=50&source=outdoor&key=${key}`)
  if (!res.ok) return Response.json({ error: 'Street View unavailable' }, { status: 502 })
  const meta = (await res.json()) as Meta
  if (meta.status !== 'OK' || !meta.pano_id || !meta.location) {
    return Response.json({ pano: null }, { headers: { 'Cache-Control': 'private, max-age=600' } })
  }
  return Response.json(
    { pano: meta.pano_id, heading: bearing(meta.location, { lat, lng }) },
    { headers: { 'Cache-Control': 'private, max-age=600' } },
  )
}

// No rate-limit rule: the free plan allows two, used by search and classify (like /api/photo).
export const config: Config = { path: '/api/streetview' }

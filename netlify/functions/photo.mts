import type { Config } from '@netlify/functions'
import { isPhotoName } from '../../shared/photoName'
import { photoUri } from '../lib/google'

// GET /api/photo?name=places/.../photos/...&w=800 → 302 to a short-lived Google image URL.
// Lets <img src> point here without the API key ever reaching the browser. Nothing is stored.
export default async (req: Request) => {
  const key = process.env.GOOGLE_PLACES_KEY
  if (!key) return Response.json({ error: 'GOOGLE_PLACES_KEY is not set' }, { status: 500 })

  const params = new URL(req.url).searchParams
  const name = params.get('name')
  if (!isPhotoName(name)) return Response.json({ error: 'Invalid photo name' }, { status: 400 })
  const w = Math.min(1600, Math.max(100, Number(params.get('w')) || 800))

  try {
    const uri = await photoUri(name, w, key)
    return new Response(null, {
      status: 302,
      headers: { Location: uri, 'Cache-Control': 'private, max-age=600' },
    })
  } catch (e) {
    console.error('photo failed', e)
    return Response.json({ error: 'Photo unavailable' }, { status: 502 })
  }
}

export const config: Config = { path: '/api/photo' }

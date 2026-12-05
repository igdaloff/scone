import type { Config } from '@netlify/functions'

const KEYS = ['GOOGLE_PLACES_KEY', 'GOOGLE_MAPS_BROWSER_KEY', 'ANTHROPIC_API_KEY'] as const

// Reports only whether each key is set, never its value.
export default async () => {
  const env = Object.fromEntries(KEYS.map((k) => [k, Boolean(process.env[k])]))
  return Response.json({ ok: true, time: new Date().toISOString(), env })
}

export const config: Config = {
  path: '/api/health',
}

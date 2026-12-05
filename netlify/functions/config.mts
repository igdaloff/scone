import type { Config } from '@netlify/functions'

// The Maps JS key is a browser key by design; it must be restricted by HTTP referrer in Google Cloud.
export default async () =>
  Response.json(
    { mapsKey: process.env.GOOGLE_MAPS_BROWSER_KEY ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  )

export const config: Config = { path: '/api/config' }

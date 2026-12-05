import { isPhotoName } from '../../shared/photoName'

/** Resolve a photo resource name to a short-lived image URL. The API key stays server-side. */
export async function photoUri(name: string, maxWidthPx: number, key: string): Promise<string> {
  if (!isPhotoName(name)) throw new Error('Invalid photo name')
  const url = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidthPx}&skipHttpRedirect=true`
  const res = await fetch(url, { headers: { 'X-Goog-Api-Key': key } })
  if (!res.ok) throw new Error(`Photo media error ${res.status}`)
  const data = (await res.json()) as { photoUri?: string }
  if (!data.photoUri) throw new Error('Photo media response had no photoUri')
  return data.photoUri
}

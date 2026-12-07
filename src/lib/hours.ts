import type { Place } from '../../shared/types'

/** Show the closing time when a place closes within this long. */
export const CLOSING_SOON_MS = 90 * 60_000

/**
 * "closes 21:30" (in the viewer's clock style) when an open place closes soon, otherwise null.
 * The time is the place's local time, using its UTC offset, whatever time zone the viewer is in.
 */
export function closingSoon(place: Place, now = Date.now(), locale?: string): string | null {
  const hours = place.currentOpeningHours
  if (!hours?.openNow || !hours.nextCloseTime) return null
  const closes = Date.parse(hours.nextCloseTime)
  if (!Number.isFinite(closes) || closes <= now || closes - now > CLOSING_SOON_MS) return null
  // Shift into the place's local time, then format as if it were UTC.
  const local = new Date(closes + (place.utcOffsetMinutes ?? 0) * 60_000)
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(local)
    .replace(/\s?([AP])\.?M\.?$/i, (_, m: string) => `${m.toLowerCase()}m`)
  return `closes ${time}`
}

import { DEFAULT_CENTER, type LatLng } from '../../shared/types'

export type StartPoint = LatLng & { fromUser: boolean }

/** If the location prompt is left unanswered this long, start in Palermo (and move later if they allow it). */
const FALLBACK_AFTER_MS = 8000

const PALERMO: StartPoint = { ...DEFAULT_CENTER, fromUser: false }

let pending: Promise<StartPoint> | null = null
let onLate: ((p: StartPoint) => void) | null = null

/**
 * Where the app opens: the visitor's location if they allow it (the browser asks on first visit),
 * otherwise Palermo. Denying, an error, or no location support falls back straight away.
 * Asked once per page load, so React's double-run of effects in development doesn't prompt twice.
 */
export function findStart(lateFix?: (p: StartPoint) => void): Promise<StartPoint> {
  onLate = lateFix ?? null
  if (pending) return pending
  if (!('geolocation' in navigator)) return (pending = Promise.resolve(PALERMO))
  pending = new Promise((resolve) => {
    let settled = false
    const finish = (p: StartPoint) => {
      if (!settled) {
        settled = true
        resolve(p)
      } else if (p.fromUser) {
        // They allowed location after we had already fallen back to Palermo.
        onLate?.(p)
      }
    }
    const timer = setTimeout(() => finish(PALERMO), FALLBACK_AFTER_MS)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer)
        finish({ latitude: pos.coords.latitude, longitude: pos.coords.longitude, fromUser: true })
      },
      () => {
        clearTimeout(timer)
        finish(PALERMO)
      },
      { enableHighAccuracy: false, maximumAge: 5 * 60_000, timeout: 10_000 },
    )
  })
  return pending
}

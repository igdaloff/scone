import type { Filters, Place } from './types'

/** Merge result lists from several tiles, keeping the first copy of each place ID. */
export function mergeById(lists: Place[][]): Place[] {
  const seen = new Map<string, Place>()
  for (const list of lists) {
    for (const p of list) {
      if (p?.id && !seen.has(p.id)) seen.set(p.id, p)
    }
  }
  return [...seen.values()]
}

/** Keep places with rating >= minRating and minReviews <= reviews <= maxReviews. Missing values fail. */
/**
 * Keep places with rating >= minRating and minReviews <= reviews <= maxReviews. Missing values fail.
 * With openNow on, only places Google reports as open right now pass (unknown hours fail).
 */
/**
 * Places to stay. Google's "restaurant" search also returns hotels with a dining room; Nearby Search skips these
 * primary types (so they don't use up result slots) and the filter drops any that slip through. Bars, cafés and
 * other food places stay in. Every entry must be a valid Places type, or the whole search fails (HTTP 400).
 */
export const LODGING_TYPES = ['hotel', 'lodging', 'bed_and_breakfast', 'guest_house', 'hostel', 'inn', 'motel', 'resort_hotel']

const LODGING = new Set(LODGING_TYPES)

/** False for hotels and other places to stay, by Google's primary type. */
export function isNotLodging(primaryType: string | undefined): boolean {
  return !primaryType || !LODGING.has(primaryType)
}

export function passesFilters(p: Place, f: Filters): boolean {
  return (
    isNotLodging(p.primaryType) &&
    typeof p.rating === 'number' &&
    typeof p.userRatingCount === 'number' &&
    p.rating >= f.minRating &&
    p.userRatingCount >= f.minReviews &&
    p.userRatingCount <= f.maxReviews &&
    (!f.openNow || p.currentOpeningHours?.openNow === true)
  )
}

export function applyFilters(places: Place[], f: Filters): Place[] {
  return places.filter((p) => passesFilters(p, f))
}

/** Highest rated first; ties broken by more reviews. */
export function sortPlaces(places: Place[]): Place[] {
  return [...places].sort(
    (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.userRatingCount ?? 0) - (a.userRatingCount ?? 0),
  )
}

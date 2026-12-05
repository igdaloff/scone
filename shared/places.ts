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
export function passesFilters(p: Place, f: Filters): boolean {
  return (
    typeof p.rating === 'number' &&
    typeof p.userRatingCount === 'number' &&
    p.rating >= f.minRating &&
    p.userRatingCount >= f.minReviews &&
    p.userRatingCount <= f.maxReviews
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

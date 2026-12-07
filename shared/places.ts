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
 * Places that aren't mainly somewhere to eat a meal. Google's "restaurant" search also returns hotels with a
 * dining room, bars and cafés that serve some food; Nearby Search skips these primary types so they don't use up
 * result slots. Every entry must be a valid Places type, or the whole search fails (HTTP 400).
 */
export const NOT_RESTAURANT_TYPES = [
  'hotel',
  'lodging',
  'bed_and_breakfast',
  'guest_house',
  'hostel',
  'inn',
  'motel',
  'resort_hotel',
  'bar',
  'cocktail_bar',
  'wine_bar',
  'pub',
  'night_club',
  'cafe',
  'coffee_shop',
  'tea_house',
  'dessert_shop',
  'ice_cream_shop',
  'bakery',
  'food_store',
  'grocery_store',
  'supermarket',
  'cultural_center',
]

/** Eateries without "restaurant" in their type name that still count as somewhere to eat a meal. */
const EATERY_TYPES = new Set([
  'bistro',
  'brasserie',
  'gastropub',
  'diner',
  'steak_house',
  'deli',
  'sandwich_shop',
  'meal_takeaway',
  'pizza_delivery',
  'cafeteria',
  'food_court',
  'bar_and_grill',
])

/** True for restaurants and eateries, by Google's primary type. Places with no primary type came from a restaurant search, so they stay. */
export function isRestaurant(primaryType: string | undefined): boolean {
  if (!primaryType) return true
  return primaryType === 'restaurant' || primaryType.endsWith('_restaurant') || EATERY_TYPES.has(primaryType)
}

export function passesFilters(p: Place, f: Filters): boolean {
  return (
    isRestaurant(p.primaryType) &&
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

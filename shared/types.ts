export type LatLng = { latitude: number; longitude: number }

export type Bounds = { north: number; south: number; east: number; west: number }

export type Circle = { center: LatLng; radius: number }

export type AuthorAttribution = { displayName?: string; uri?: string; photoUri?: string }

export type PlacePhoto = {
  name: string
  widthPx?: number
  heightPx?: number
  authorAttributions?: AuthorAttribution[]
}

/** A place as returned by Places API (New) with our field mask. */
export type Place = {
  id: string
  displayName?: { text: string; languageCode?: string }
  location?: LatLng
  rating?: number
  userRatingCount?: number
  photos?: PlacePhoto[]
  googleMapsUri?: string
  priceLevel?: string
  primaryType?: string
  shortFormattedAddress?: string
  /** Requested as openNow and nextCloseTime (UTC, RFC 3339); absent when Google has no hours for the place. */
  currentOpeningHours?: { openNow?: boolean; nextCloseTime?: string }
  /** The place's current offset from UTC, in minutes. */
  utcOffsetMinutes?: number
  /** Requested as regionCode only: the country, e.g. "IT", "US". */
  postalAddress?: { regionCode?: string }
}

export type Filters = { minRating: number; minReviews: number; maxReviews: number; openNow: boolean }

export const DEFAULT_FILTERS: Filters = { minRating: 4.0, minReviews: 100, maxReviews: 3000, openNow: true }

/** Quattro Canti, Palermo. */
export const DEFAULT_CENTER: LatLng = { latitude: 38.1157, longitude: 13.3613 }

export type SearchResponse = { places: Place[]; tiles: number; fetched: number }

/** A place found by typed search, used to move the map. */
export type GeocodeResult = {
  name: string
  address?: string
  location: LatLng
  /** Google's suggested view for the place (a city is large, a café small). */
  viewport?: { low: LatLng; high: LatLng }
}

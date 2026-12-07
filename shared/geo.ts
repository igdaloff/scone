import type { Bounds, Circle, LatLng } from './types'

const EARTH_RADIUS_M = 6_371_000
const toRad = (d: number) => (d * Math.PI) / 180

/** Great-circle distance in metres. */
export function distanceM(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}

/** Bounds of a box of the given half-size (metres) around a centre. */
export function boundsAround(center: LatLng, halfSizeM: number): Bounds {
  const dLat = (halfSizeM / EARTH_RADIUS_M) * (180 / Math.PI)
  const dLng = dLat / Math.cos(toRad(center.latitude))
  return {
    north: center.latitude + dLat,
    south: center.latitude - dLat,
    east: center.longitude + dLng,
    west: center.longitude - dLng,
  }
}

export function isValidBounds(b: Bounds): boolean {
  return (
    [b.north, b.south, b.east, b.west].every(Number.isFinite) &&
    b.north <= 90 && b.south >= -90 && b.north > b.south &&
    b.east <= 180 && b.west >= -180 && b.east > b.west
  )
}

/**
 * Split bounds into a grid of circles that together cover the area.
 * Aims for cells about `targetCellM` across, capped at `maxPerSide` per side
 * so a zoomed-out map can't fan out into hundreds of API calls.
 * (Bounds that cross the antimeridian are not supported.)
 */
export function tileBounds(b: Bounds, targetCellM = 1000, maxPerSide = 3): Circle[] {
  const mid = (b.north + b.south) / 2
  const heightM = distanceM({ latitude: b.south, longitude: b.west }, { latitude: b.north, longitude: b.west })
  const widthM = distanceM({ latitude: mid, longitude: b.west }, { latitude: mid, longitude: b.east })
  const rows = Math.min(maxPerSide, Math.max(1, Math.ceil(heightM / targetCellM)))
  const cols = Math.min(maxPerSide, Math.max(1, Math.ceil(widthM / targetCellM)))
  const cellLat = (b.north - b.south) / rows
  const cellLng = (b.east - b.west) / cols
  // Circle circumscribing one cell, so neighbouring circles leave no gaps.
  const radius = Math.min(50_000, Math.hypot(heightM / rows, widthM / cols) / 2)

  const circles: Circle[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      circles.push({
        center: { latitude: b.south + cellLat * (r + 0.5), longitude: b.west + cellLng * (c + 0.5) },
        radius,
      })
    }
  }
  return circles
}

/**
 * True when two map areas are essentially the same view: the new centre sits within the middle 40% of the old area
 * and neither side has grown or shrunk past 2×. Used to skip re-searching when the map merely settles or nudges.
 */
export function nearlySameArea(a: Bounds, b: Bounds): boolean {
  const latA = a.north - a.south
  const lngA = a.east - a.west
  const latB = b.north - b.south
  const lngB = b.east - b.west
  if (latA <= 0 || lngA <= 0 || latB <= 0 || lngB <= 0) return false
  const dLat = Math.abs((a.north + a.south) / 2 - (b.north + b.south) / 2)
  const dLng = Math.abs((a.east + a.west) / 2 - (b.east + b.west) / 2)
  const ratio = (x: number, y: number) => Math.max(x, y) / Math.min(x, y)
  return dLat <= latA * 0.2 && dLng <= lngA * 0.2 && ratio(latA, latB) <= 2 && ratio(lngA, lngB) <= 2
}

import { describe, expect, it } from 'vitest'
import { boundsAround, distanceM, isValidBounds, tileBounds } from './geo'
import { DEFAULT_CENTER } from './types'

describe('tileBounds', () => {
  it('uses one circle for a small area', () => {
    const tiles = tileBounds(boundsAround(DEFAULT_CENTER, 300))
    expect(tiles).toHaveLength(1)
  })

  it('caps the grid at 3x3 for a large area', () => {
    expect(tileBounds(boundsAround(DEFAULT_CENTER, 20_000))).toHaveLength(9)
  })

  it('covers every corner of the bounds with some circle', () => {
    const b = boundsAround(DEFAULT_CENTER, 1500)
    const tiles = tileBounds(b)
    const corners = [
      { latitude: b.north, longitude: b.east },
      { latitude: b.north, longitude: b.west },
      { latitude: b.south, longitude: b.east },
      { latitude: b.south, longitude: b.west },
    ]
    for (const corner of corners) {
      expect(tiles.some((t) => distanceM(t.center, corner) <= t.radius + 1)).toBe(true)
    }
  })

  it('keeps radius within the API max of 50 km', () => {
    const tiles = tileBounds({ north: 60, south: 30, east: 30, west: 0 })
    expect(Math.max(...tiles.map((t) => t.radius))).toBeLessThanOrEqual(50_000)
  })
})

describe('isValidBounds', () => {
  it('accepts normal bounds and rejects inverted or non-numeric ones', () => {
    expect(isValidBounds(boundsAround(DEFAULT_CENTER, 1000))).toBe(true)
    expect(isValidBounds({ north: 1, south: 2, east: 2, west: 1 })).toBe(false)
    expect(isValidBounds({ north: NaN, south: 0, east: 1, west: 0 })).toBe(false)
  })
})

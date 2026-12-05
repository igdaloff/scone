import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, NO_LIMIT, sanitize } from './settings'

describe('sanitize', () => {
  it('returns defaults for junk', () => {
    expect(sanitize(null)).toEqual(DEFAULT_SETTINGS)
    expect(sanitize('x')).toEqual(DEFAULT_SETTINGS)
    expect(sanitize({ minRating: 'high' })).toEqual(DEFAULT_SETTINGS)
  })
  it('clamps rating to 3.5–5.0 and rounds to one decimal', () => {
    expect(sanitize({ minRating: 2 }).minRating).toBe(3.5)
    expect(sanitize({ minRating: 9 }).minRating).toBe(5)
    expect(sanitize({ minRating: 4.26 }).minRating).toBe(4.3)
  })
  it('snaps review counts to slider stops and orders them', () => {
    const s = sanitize({ minReviews: 3100, maxReviews: 90 })
    expect(s).toMatchObject({ minReviews: 100, maxReviews: 3000 })
    expect(sanitize({ maxReviews: 5_000_000 }).maxReviews).toBe(NO_LIMIT)
  })
  it('keeps open now on unless explicitly switched off', () => {
    expect(sanitize({}).openNow).toBe(true)
    expect(sanitize({ openNow: 'no' }).openNow).toBe(true)
    expect(sanitize({ openNow: false }).openNow).toBe(false)
  })
  it('keeps the toggle only when strictly true', () => {
    expect(sanitize({ showNoVibe: true }).showNoVibe).toBe(true)
    expect(sanitize({ showNoVibe: 'yes' }).showNoVibe).toBe(false)
  })
})

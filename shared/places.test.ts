import { describe, expect, it } from 'vitest'
import { applyFilters, isRestaurant, mergeById, passesFilters, sortPlaces } from './places'
import { DEFAULT_FILTERS, type Place } from './types'

const place = (id: string, rating?: number, userRatingCount?: number, openNow: boolean | null = true): Place => ({
  id,
  rating,
  userRatingCount,
  // null = Google has no hours for the place
  currentOpeningHours: openNow === null ? undefined : { openNow },
})

describe('passesFilters (defaults: 4.0+, 100–3,000 reviews)', () => {
  it.each([
    ['meets everything', place('a', 4.5, 500), true],
    ['rating exactly 4.0', place('a', 4.0, 500), true],
    ['rating 3.9', place('a', 3.9, 500), false],
    ['exactly 100 reviews', place('a', 4.2, 100), true],
    ['99 reviews', place('a', 4.2, 99), false],
    ['exactly 3,000 reviews', place('a', 4.2, 3000), true],
    ['3,001 reviews', place('a', 4.2, 3001), false],
    ['no rating', place('a', undefined, 500), false],
    ['no review count', place('a', 4.5, undefined), false],
  ])('%s', (_label, p, expected) => {
    expect(passesFilters(p, DEFAULT_FILTERS)).toBe(expected)
  })

  it('applyFilters keeps only passing places, in order', () => {
    const list = [place('a', 4.5, 500), place('b', 3.5, 500), place('c', 4.1, 5000), place('d', 4.0, 100)]
    expect(applyFilters(list, DEFAULT_FILTERS).map((p) => p.id)).toEqual(['a', 'd'])
  })
})

describe('open now', () => {
  it('is on by default and keeps only places open right now', () => {
    expect(passesFilters(place('a', 4.5, 500, true), DEFAULT_FILTERS)).toBe(true)
    expect(passesFilters(place('a', 4.5, 500, false), DEFAULT_FILTERS)).toBe(false)
    expect(passesFilters(place('a', 4.5, 500, null), DEFAULT_FILTERS)).toBe(false)
  })
  it('lets closed and unknown places through when turned off', () => {
    const f = { ...DEFAULT_FILTERS, openNow: false }
    expect(passesFilters(place('a', 4.5, 500, false), f)).toBe(true)
    expect(passesFilters(place('a', 4.5, 500, null), f)).toBe(true)
  })
})

describe('mergeById', () => {
  it('dedupes across tiles, keeping first occurrence and order', () => {
    const t1 = [place('a', 4.1, 200), place('b', 4.2, 300)]
    const t2 = [{ ...place('b', 1, 1) }, place('c', 4.3, 400)]
    const merged = mergeById([t1, t2])
    expect(merged.map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(merged[1].rating).toBe(4.2)
  })

  it('handles empty tiles and skips entries without an id', () => {
    expect(mergeById([[], [{ id: '' } as Place, place('x', 4, 100)], []]).map((p) => p.id)).toEqual(['x'])
  })
})

describe('sortPlaces', () => {
  it('sorts by rating, then review count', () => {
    const sorted = sortPlaces([place('a', 4.2, 100), place('b', 4.7, 50), place('c', 4.2, 900)])
    expect(sorted.map((p) => p.id)).toEqual(['b', 'c', 'a'])
  })
})

describe('isRestaurant (by primary type)', () => {
  it.each([
    ['restaurant', true],
    ['italian_restaurant', true],
    ['pizza_restaurant', true],
    ['sandwich_shop', true],
    ['deli', true],
    ['bistro', true],
    [undefined, true],
    ['hotel', false],
    ['bed_and_breakfast', false],
    ['bar', false],
    ['cocktail_bar', false],
    ['coffee_shop', false],
    ['bakery', false],
    ['cultural_center', false],
  ])('%s → %s', (type, expected) => {
    expect(isRestaurant(type)).toBe(expected)
  })

  it('drops a hotel even when it passes every other filter', () => {
    expect(passesFilters({ ...place('h', 4.6, 900), primaryType: 'hotel' }, DEFAULT_FILTERS)).toBe(false)
  })
})

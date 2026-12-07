import { describe, expect, it } from 'vitest'
import { currencyFor, priceLabel } from './price'

describe('priceLabel (local currency)', () => {
  it.each([
    ['PRICE_LEVEL_MODERATE', 'IT', '€€'],
    ['PRICE_LEVEL_INEXPENSIVE', 'US', '$'],
    ['PRICE_LEVEL_EXPENSIVE', 'GB', '£££'],
    ['PRICE_LEVEL_MODERATE', 'JP', '¥¥'],
    ['PRICE_LEVEL_MODERATE', 'CH', 'CHF 2/4'],
    ['PRICE_LEVEL_MODERATE', 'ZZ', '$$'],
    ['PRICE_LEVEL_MODERATE', undefined, '$$'],
  ])('%s in %s → %s', (level, region, expected) => {
    expect(priceLabel(level, region)).toBe(expected)
  })

  it('shows nothing without a price level', () => {
    expect(priceLabel(undefined, 'IT')).toBeNull()
    expect(priceLabel('PRICE_LEVEL_FREE', 'IT')).toBeNull()
  })

  it('knows Bulgaria uses the euro (since 2026) and Croatia too', () => {
    expect(currencyFor('BG')).toBe('EUR')
    expect(currencyFor('hr')).toBe('EUR')
  })
})

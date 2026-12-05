import { describe, expect, it } from 'vitest'
import { kindLabel } from './kinds'

describe('kindLabel', () => {
  it('labels kinds plainly', () => {
    expect(kindLabel('pizza_restaurant')).toBe('pizzeria')
    expect(kindLabel('seafood_restaurant')).toBe('seafood')
    expect(kindLabel('kebab_shop')).toBe('kebab')
    expect(kindLabel('japanese_restaurant')).toBe('japanese')
    expect(kindLabel(undefined)).toBe('restaurant')
  })
})

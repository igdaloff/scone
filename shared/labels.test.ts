import { describe, expect, it } from 'vitest'
import { isVibe, vibeOrder, type PhotoLabel } from './labels'
import { isPhotoName } from './photoName'

const l = (index: number, label: PhotoLabel['label'], confidence = 0.9): PhotoLabel => ({ index, label, confidence })

describe('isVibe', () => {
  it('only allows interior, people and exterior', () => {
    expect(['interior', 'people', 'exterior'].every((x) => isVibe(l(0, x as PhotoLabel['label'])))).toBe(true)
    expect(['food', 'drink', 'menu', 'other'].some((x) => isVibe(l(0, x as PhotoLabel['label'])))).toBe(false)
  })
  it('hides low-confidence vibe labels', () => {
    expect(isVibe(l(0, 'interior', 0.59))).toBe(false)
    expect(isVibe(l(0, 'interior', 0.6))).toBe(true)
  })
})

describe('vibeOrder', () => {
  it('puts interior first, then people, then exterior, and drops food', () => {
    const order = vibeOrder([l(0, 'exterior'), l(1, 'food'), l(2, 'people'), l(3, 'interior', 0.7), l(4, 'interior', 0.95)])
    expect(order).toEqual([4, 3, 2, 0])
  })
})

describe('isPhotoName', () => {
  it('accepts a photo of the given place and rejects others', () => {
    expect(isPhotoName('places/abc_1/photos/XyZ-9', 'abc_1')).toBe(true)
    expect(isPhotoName('places/abc_1/photos/XyZ-9', 'other')).toBe(false)
    expect(isPhotoName('places/abc/photos/../../etc')).toBe(false)
    expect(isPhotoName('https://evil.example/x')).toBe(false)
    expect(isPhotoName(42)).toBe(false)
  })
})

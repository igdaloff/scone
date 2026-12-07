import { describe, expect, it } from 'vitest'
import type { Place } from '../../shared/types'
import { closingSoon } from './hours'

const NOW = Date.parse('2026-12-06T19:00:00Z') // 20:00 in Palermo (UTC+1)
const place = (closesUtc: string | undefined, openNow = true, utcOffsetMinutes = 60): Place => ({
  id: 'p',
  utcOffsetMinutes,
  currentOpeningHours: { openNow, nextCloseTime: closesUtc },
})

describe('closingSoon', () => {
  it('shows the place-local closing time within 90 minutes (24-hour locale)', () => {
    expect(closingSoon(place('2026-12-06T20:30:00Z'), NOW, 'en-GB')).toBe('closes 21:30')
  })

  it('uses the viewer clock style (12-hour locale)', () => {
    expect(closingSoon(place('2026-12-06T20:30:00Z'), NOW, 'en-US')).toBe('closes 9:30pm')
  })

  it('uses the place time zone, not the viewer’s', () => {
    // Tokyo, UTC+9: 04:00Z is 13:00 there.
    expect(closingSoon(place('2026-12-07T04:00:00Z', true, 540), Date.parse('2026-12-07T03:00:00Z'), 'en-GB')).toBe('closes 13:00')
  })

  it.each([
    ['closes in 3 hours', place('2026-12-06T22:00:00Z')],
    ['closed now', place('2026-12-06T20:30:00Z', false)],
    ['no closing time', place(undefined)],
    ['closing time already passed', place('2026-12-06T18:59:00Z')],
  ])('nothing when %s', (_, p) => {
    expect(closingSoon(p, NOW, 'en-GB')).toBeNull()
  })
})

export const MAX_COLLAGE = 6

export type Template = { areas: string[]; cols: string; rows: string }

// Cells are named a..f in display order; "a" is the hero (interior first).
export const WIDE: Record<number, Template> = {
  1: { areas: ['a'], cols: '1fr', rows: '1fr' },
  2: { areas: ['a b'], cols: '1fr 1fr', rows: '1fr' },
  3: { areas: ['a b', 'a c'], cols: '2fr 1fr', rows: '1fr 1fr' },
  4: { areas: ['a b', 'c d'], cols: '1fr 1fr', rows: '1fr 1fr' },
  5: { areas: ['a a b c', 'a a d e'], cols: 'repeat(4, 1fr)', rows: '1fr 1fr' },
  6: { areas: ['a a b', 'a a c', 'd e f'], cols: 'repeat(3, 1fr)', rows: '1fr 1fr 1fr' },
}

// Portrait phones: stack instead of splitting the narrow width.
export const TALL: Record<number, Template> = {
  1: WIDE[1],
  2: { areas: ['a', 'b'], cols: '1fr', rows: '1fr 1fr' },
  3: { areas: ['a a', 'b c'], cols: '1fr 1fr', rows: '2fr 1fr' },
  4: WIDE[4],
  5: { areas: ['a a', 'b c', 'd e'], cols: '1fr 1fr', rows: '2fr 1fr 1fr' },
  6: WIDE[6],
}

import { describe, expect, it } from 'vitest'
import { TALL, WIDE } from './collageTemplates'

// Every template must use exactly n cells named a.., each forming one rectangle, with rows/cols matching.
function check(t: { areas: string[]; cols: string; rows: string }, n: number) {
  const grid = t.areas.map((r) => r.split(' '))
  const width = grid[0].length
  expect(grid.every((r) => r.length === width)).toBe(true)
  const colCount = t.cols.startsWith('repeat(') ? Number(t.cols.match(/repeat\((\d+)/)![1]) : t.cols.split(' ').length
  expect(colCount).toBe(width)
  expect(t.rows.split(' ').length).toBe(grid.length)

  const names = [...new Set(grid.flat())].sort()
  expect(names).toEqual('abcdef'.slice(0, n).split(''))
  for (const name of names) {
    const cells = grid.flatMap((r, y) => r.map((c, x) => (c === name ? [x, y] : null)).filter(Boolean)) as number[][]
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1])
    const area = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1)
    expect(area, `cell ${name} must be a rectangle`).toBe(cells.length)
  }
}

describe('collage templates', () => {
  for (let n = 1; n <= 6; n++) {
    it(`wide layout for ${n} photo(s) is valid`, () => check(WIDE[n], n))
    it(`tall layout for ${n} photo(s) is valid`, () => check(TALL[n], n))
  }
})

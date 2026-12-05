import { DEFAULT_FILTERS, type Filters } from '../../shared/types'

export type Settings = Filters & { showNoVibe: boolean }

export const DEFAULT_SETTINGS: Settings = { ...DEFAULT_FILTERS, showNoVibe: false }

export const RATING_MIN = 3.5
export const RATING_MAX = 5.0

/** Review-count slider stops; the last one means "no upper limit". */
export const REVIEW_STEPS = [0, 25, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000, 1_000_000] as const
export const NO_LIMIT = REVIEW_STEPS[REVIEW_STEPS.length - 1]

const KEY = 'scone:settings:v1'

/** Snap a review count to the nearest slider stop index. */
export function reviewStepIndex(value: number): number {
  let best = 0
  REVIEW_STEPS.forEach((s, i) => {
    if (Math.abs(s - value) < Math.abs(REVIEW_STEPS[best] - value)) best = i
  })
  return best
}

export function formatReviews(n: number): string {
  return n >= NO_LIMIT ? 'any' : n.toLocaleString('en-US')
}

/** Coerce anything (e.g. stale or hand-edited storage) into valid settings. */
export function sanitize(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  const minRating = Math.min(RATING_MAX, Math.max(RATING_MIN, Math.round(num(r.minRating, DEFAULT_SETTINGS.minRating) * 10) / 10))
  let minReviews = REVIEW_STEPS[reviewStepIndex(num(r.minReviews, DEFAULT_SETTINGS.minReviews))]
  let maxReviews = REVIEW_STEPS[reviewStepIndex(num(r.maxReviews, DEFAULT_SETTINGS.maxReviews))]
  if (minReviews > maxReviews) [minReviews, maxReviews] = [maxReviews, minReviews]
  // Open now defaults on; only an explicit false (the toggle switched off) turns it off.
  return { minRating, minReviews, maxReviews, openNow: r.openNow !== false, showNoVibe: r.showNoVibe === true }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT_SETTINGS
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Private mode or storage full: settings just won't persist.
  }
}

export const toFilters = ({ minRating, minReviews, maxReviews, openNow }: Settings): Filters => ({
  minRating,
  minReviews,
  maxReviews,
  openNow,
})

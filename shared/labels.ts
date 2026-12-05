export const LABELS = ['interior', 'exterior', 'people', 'food', 'drink', 'menu', 'other'] as const
export type Label = (typeof LABELS)[number]

/** Labels allowed in a collage. Everything else (food, drink, menu, other) is hidden. */
export const VIBE_LABELS: readonly Label[] = ['interior', 'people', 'exterior']

/** Below this confidence a vibe label is treated as unsure and hidden, so food never slips through. */
export const MIN_VIBE_CONFIDENCE = 0.6

export type PhotoLabel = { index: number; label: Label; confidence: number }

export type ClassifyResponse = { labels: PhotoLabel[]; cached: boolean }

export function isVibe(l: PhotoLabel): boolean {
  return VIBE_LABELS.includes(l.label) && l.confidence >= MIN_VIBE_CONFIDENCE
}

/** Indexes of vibe photos, hero-first: interior, then people, then exterior; higher confidence first within each. */
export function vibeOrder(labels: PhotoLabel[]): number[] {
  return labels
    .filter(isVibe)
    .sort((a, b) => VIBE_LABELS.indexOf(a.label) - VIBE_LABELS.indexOf(b.label) || b.confidence - a.confidence)
    .map((l) => l.index)
}

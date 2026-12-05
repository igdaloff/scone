import { useEffect, useRef } from 'react'
import {
  DEFAULT_SETTINGS,
  RATING_MAX,
  RATING_MIN,
  REVIEW_STEPS,
  formatReviews,
  reviewStepIndex,
  type Settings,
} from '../lib/settings'

type Props = {
  open: boolean
  settings: Settings
  onChange: (s: Settings) => void
  onClose: () => void
}

export function SettingsDrawer({ open, settings, onChange, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    panelRef.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const minIdx = reviewStepIndex(settings.minReviews)
  const maxIdx = reviewStepIndex(settings.maxReviews)
  const last = REVIEW_STEPS.length - 1
  const isDefault = JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS)

  return (
    <div className={`fixed inset-0 z-40 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        className={`absolute inset-y-0 right-0 flex w-[min(22rem,100%)] flex-col gap-7 overflow-y-auto bg-stone-950 p-6 pt-[max(1.5rem,env(safe-area-inset-top))] text-stone-100 shadow-2xl outline-none transition-transform duration-200 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button type="button" onClick={onClose} className="rounded-full px-3 py-1 text-sm text-stone-400 hover:bg-stone-800 hover:text-white">
            Done
          </button>
        </div>

        <section>
          <div className="flex items-baseline justify-between">
            <label htmlFor="min-rating" className="text-sm text-stone-300">Minimum rating</label>
            <span className="font-semibold"><span className="text-amber-300">★</span> {settings.minRating.toFixed(1)}</span>
          </div>
          <input
            id="min-rating"
            type="range"
            min={RATING_MIN}
            max={RATING_MAX}
            step={0.1}
            value={settings.minRating}
            onChange={(e) => onChange({ ...settings, minRating: Math.round(Number(e.target.value) * 10) / 10 })}
            className="mt-3 w-full accent-amber-400"
          />
          <div className="mt-1 flex justify-between text-xs text-stone-500">
            <span>{RATING_MIN.toFixed(1)}</span>
            <span>{RATING_MAX.toFixed(1)}</span>
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-stone-300" id="reviews-label">Reviews</span>
            <span className="font-semibold">
              {formatReviews(REVIEW_STEPS[minIdx])} – {formatReviews(REVIEW_STEPS[maxIdx])}
            </span>
          </div>
          <div className="dual-range relative mt-3 h-6" role="group" aria-labelledby="reviews-label">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-stone-700" />
            <div
              className="absolute top-1/2 h-1 -translate-y-1/2 rounded bg-amber-400"
              style={{ left: `${(minIdx / last) * 100}%`, right: `${100 - (maxIdx / last) * 100}%` }}
            />
            <input
              type="range"
              aria-label="Minimum reviews"
              aria-valuetext={formatReviews(REVIEW_STEPS[minIdx])}
              min={0}
              max={last}
              step={1}
              value={minIdx}
              onChange={(e) => {
                const i = Math.min(Number(e.target.value), maxIdx)
                onChange({ ...settings, minReviews: REVIEW_STEPS[i] })
              }}
            />
            <input
              type="range"
              aria-label="Maximum reviews"
              aria-valuetext={formatReviews(REVIEW_STEPS[maxIdx])}
              min={0}
              max={last}
              step={1}
              value={maxIdx}
              onChange={(e) => {
                const i = Math.max(Number(e.target.value), minIdx)
                onChange({ ...settings, maxReviews: REVIEW_STEPS[i] })
              }}
            />
          </div>
          <p className="mt-2 text-xs text-stone-500">Fewer reviews finds quieter places; a lower maximum skips the famous ones.</p>
        </section>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="text-sm text-stone-300">Show places with no room photos</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.showNoVibe}
            onChange={(e) => onChange({ ...settings, showNoVibe: e.target.checked })}
            className="h-5 w-5 accent-amber-400"
          />
        </label>

        <button
          type="button"
          disabled={isDefault}
          onClick={() => onChange(DEFAULT_SETTINGS)}
          className="mt-auto rounded-full border border-stone-700 px-4 py-2 text-sm text-stone-200 hover:bg-stone-800 disabled:opacity-40 disabled:hover:bg-transparent"
        >
          Reset to defaults
        </button>
      </div>
    </div>
  )
}

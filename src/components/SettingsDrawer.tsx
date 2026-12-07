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

/**
 * A native modal <dialog>: showModal() puts it in the top layer, makes the rest of the page inert, traps Tab, closes on
 * Escape and returns focus to the gear. Every way of closing (Escape, backdrop, Done) ends in the dialog's close event,
 * which is the one place React's open state is set back to false. Slide and backdrop fade live in index.css.
 */
export function SettingsDrawer({ open, settings, onChange, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.focus() // the panel itself, not the first slider
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const close = () => ref.current?.close()

  const minIdx = reviewStepIndex(settings.minReviews)
  const maxIdx = reviewStepIndex(settings.maxReviews)
  const last = REVIEW_STEPS.length - 1
  const isDefault = JSON.stringify(settings) === JSON.stringify(DEFAULT_SETTINGS)

  return (
    <dialog
      ref={ref}
      aria-label="Settings"
      tabIndex={-1}
      // Light dismiss: native where closedby is supported; elsewhere a click that lands on the dialog box itself
      // (only the ::backdrop area, since the content fills the box) closes it.
      closedby="any"
      onClick={(e) => e.target === e.currentTarget && close()}
      onClose={onClose}
      className="settings-drawer text-ink outline-none"
    >
        <div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto p-6 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <h2 className="text-lg font-bold">Settings</h2>

        <section>
          <div className="flex items-baseline justify-between">
            <label htmlFor="min-rating" className="text-sm text-muted">Minimum rating</label>
            <span className="font-bold tabular-nums">★ {settings.minRating.toFixed(1)}</span>
          </div>
          <input
            id="min-rating"
            type="range"
            min={RATING_MIN}
            max={RATING_MAX}
            step={0.1}
            value={settings.minRating}
            onChange={(e) => onChange({ ...settings, minRating: Math.round(Number(e.target.value) * 10) / 10 })}
            className="mt-3 w-full"
          />
          <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
            <span>{RATING_MIN.toFixed(1)}</span>
            <span>{RATING_MAX.toFixed(1)}</span>
          </div>
        </section>

        <section>
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted" id="reviews-label">Reviews</span>
            <span className="font-bold tabular-nums">
              {formatReviews(REVIEW_STEPS[minIdx])} – {formatReviews(REVIEW_STEPS[maxIdx])}
            </span>
          </div>
          <div className="dual-range relative mt-3 h-6" role="group" aria-labelledby="reviews-label">
            <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-muted" />
            <div
              className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-ink"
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
          <p className="mt-2 text-xs text-muted">Fewer reviews: quieter places. A lower maximum skips the famous ones.</p>
        </section>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="text-sm text-muted">Open now</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.openNow}
            onChange={(e) => onChange({ ...settings, openNow: e.target.checked })}
            className="size-5 accent-[var(--ink)]"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4">
          <span className="text-sm text-muted">Show places with no room photos</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.showNoVibe}
            onChange={(e) => onChange({ ...settings, showNoVibe: e.target.checked })}
            className="size-5 accent-[var(--ink)]"
          />
        </label>

        </div>

        {/* Within thumb reach at the bottom: reset beside a full-size Done. */}
        <div className="flex shrink-0 gap-3 border-t border-rule px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          <button
            type="button"
            disabled={isDefault}
            onClick={() => onChange(DEFAULT_SETTINGS)}
            className="h-12 flex-1 border border-rule px-4 text-sm hover:bg-ink hover:text-ground disabled:border-muted disabled:text-muted disabled:hover:bg-transparent"
          >
            reset to defaults
          </button>
          <button
            type="button"
            onClick={close}
            className="h-12 flex-1 border border-ink bg-ink px-4 text-sm font-bold text-ground hover:bg-transparent hover:text-ink"
          >
            Done
          </button>
        </div>
    </dialog>
  )
}

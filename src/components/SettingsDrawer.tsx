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
      {/* Sheet header, as in the platform's own sheets: Reset at the leading edge, Done at the trailing edge. */}
      <div className="relative flex shrink-0 items-center justify-between px-2 pt-2 md:pt-1">
        <div aria-hidden="true" className="absolute left-1/2 top-1.5 h-[5px] w-9 -translate-x-1/2 rounded-full bg-rule md:hidden" />
        <button
          type="button"
          disabled={isDefault}
          onClick={() => onChange(DEFAULT_SETTINGS)}
          className="h-11 px-3 text-[17px] text-tint disabled:text-muted"
        >
          Reset
        </button>
        <h2 className="text-[17px] font-semibold">Settings</h2>
        <button type="button" onClick={close} className="h-11 px-3 text-[17px] font-semibold text-tint">
          Done
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
        <section className="rounded-xl bg-cell px-4 py-3">
          <div className="flex items-baseline justify-between">
            <label htmlFor="min-rating" className="text-[17px]">Minimum rating</label>
            <span className="text-[17px] text-muted tabular-nums">★ {settings.minRating.toFixed(1)}</span>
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
          <div className="mt-1 flex justify-between text-[13px] text-muted tabular-nums">
            <span>{RATING_MIN.toFixed(1)}</span>
            <span>{RATING_MAX.toFixed(1)}</span>
          </div>
        </section>

        <section className="rounded-xl bg-cell px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[17px]" id="reviews-label">Reviews</span>
            <span className="text-[17px] text-muted tabular-nums">
              {formatReviews(REVIEW_STEPS[minIdx])} – {formatReviews(REVIEW_STEPS[maxIdx])}
            </span>
          </div>
          <div className="dual-range relative mt-3 h-8" role="group" aria-labelledby="reviews-label">
            <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-rule" />
            <div
              className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-tint"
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
        </section>

        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl bg-cell px-4 py-1.5">
          <span className="text-[17px]">Open now</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.openNow}
            onChange={(e) => onChange({ ...settings, openNow: e.target.checked })}
            className="switch"
          />
        </label>
      </div>
    </dialog>
  )
}

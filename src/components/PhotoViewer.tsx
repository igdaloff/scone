import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc, streetViewSrc, type StreetView } from '../lib/api'
import { useModal } from '../lib/modal'
import { RevealImage } from './Collage'
import { ArrowIcon } from './SearchBox'

type Props = {
  photos: PlacePhoto[]
  /** Vibe photo indexes, in the order the card shows them. */
  order: number[]
  /** Street View aimed at the entrance, shown after the room photos. */
  street?: StreetView | null
  /** Slide to open on: a position in `order`, or order.length for the street. */
  start: number
  name: string
  onClose: () => void
}

/** How far a downward drag must travel to close the viewer. */
const CLOSE_DRAG_PX = 110

/**
 * Full-screen room photos: swipe or arrow between them, swipe down, tap × or press Escape to close.
 * Shows the current photo's credit, which Google requires wherever a Places photo appears.
 */
export function PhotoViewer({ photos, order, street, start, name, onClose }: Props) {
  const total = order.length + (street ? 1 : 0)
  const scroller = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [index, setIndex] = useState(start)
  const [dragY, setDragY] = useState(0)
  const touch = useRef<{ x: number; y: number; vertical: boolean | null } | null>(null)

  // Open on the photo that was tapped, without animating there.
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = start * el.clientWidth
  }, [start])

  const go = (step: number) => {
    const el = scroller.current
    if (el) el.scrollBy({ left: step * el.clientWidth, behavior: 'smooth' })
  }

  // Focus the close button; Escape closes, arrows page; hand focus back on close.
  // The app behind is inert while the viewer is open, so Tab stays in here; focus returns on close.
  useModal(true)
  useEffect(() => {
    closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
    // go() only reads the scroller ref; binding once is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose])

  // Swipe down to close: horizontal drags are left to the scroller (touch-action: pan-x).
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY, vertical: null }
  }
  const onTouchMove = (e: React.TouchEvent) => {
    const s = touch.current
    if (!s) return
    const t = e.touches[0]
    const dx = t.clientX - s.x
    const dy = t.clientY - s.y
    if (s.vertical === null && Math.hypot(dx, dy) > 8) s.vertical = Math.abs(dy) > Math.abs(dx)
    if (s.vertical) setDragY(Math.max(0, dy))
  }
  const onTouchEnd = () => {
    if (touch.current?.vertical && dragY > CLOSE_DRAG_PX) onClose()
    else setDragY(0)
    touch.current = null
  }

  const onStreet = !!street && index === order.length
  const credit = onStreet ? undefined : photos[order[index]]?.authorAttributions?.[0]
  const fade = Math.max(0.35, 1 - dragY / 400)

  return createPortal(
    <div
      data-modal
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of ${name}`}
      className="fixed inset-0 z-50 flex flex-col text-ink"
      style={{ backgroundColor: `rgb(21 20 18 / ${fade})` }}
    >
      <div className="flex shrink-0 items-center justify-between gap-4 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-4 md:pt-4">
        <p className="min-w-0 truncate text-sm tabular-nums">
          <span className="text-muted">{index + 1} / {total}</span>
          <span className="ml-3">{name}</span>
        </p>
        <button
          ref={closeBtn}
          type="button"
          onClick={onClose}
          aria-label="Close photos"
          className="flex size-[42px] shrink-0 items-center justify-center border border-rule bg-ground text-ink hover:bg-ink hover:text-ground"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragY ? 'none' : 'transform 250ms ease-out' }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget
            setIndex(Math.min(total - 1, Math.round(el.scrollLeft / Math.max(1, el.clientWidth))))
          }}
          className="flex h-full w-full touch-pan-x snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {order.map((i, n) => (
            <div key={i} className="h-full w-full shrink-0 snap-center snap-always">
              <RevealImage
                src={photoSrc(photos[i].name, 1600)}
                alt={`Inside ${name}, photo ${n + 1} of ${order.length}`}
                loading={Math.abs(n - start) <= 1 ? 'eager' : 'lazy'}
                fit="contain"
              />
            </div>
          ))}
          {street && (
            <div className="relative h-full w-full shrink-0 snap-center snap-always">
              <RevealImage
                src={streetViewSrc(street)}
                alt={`The street outside ${name}`}
                loading={Math.abs(order.length - start) <= 1 ? 'eager' : 'lazy'}
                fit="contain"
              />
            </div>
          )}
        </div>
        {total > 1 && (
          <>
            <StepButton dir={-1} hidden={index === 0} onClick={() => go(-1)} />
            <StepButton dir={1} hidden={index === total - 1} onClick={() => go(1)} />
          </>
        )}
      </div>

      <p className="shrink-0 truncate px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 text-xs text-muted md:px-5">
        {onStreet ? (
          'street view · Google'
        ) : (
          <>
            photo:{' '}
            {credit?.uri ? (
              <a href={credit.uri} target="_blank" rel="noreferrer" className="underline">
                {credit.displayName ?? 'Google user'}
              </a>
            ) : (
              (credit?.displayName ?? 'Google user')
            )}
          </>
        )}
      </p>
    </div>,
    document.body,
  )
}

/** Desktop-only previous/next buttons at the sides (phones swipe). */
function StepButton({ dir, hidden, onClick }: { dir: 1 | -1; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === 1 ? 'Next photo' : 'Previous photo'}
      className={`absolute top-1/2 hidden size-[42px] -translate-y-1/2 items-center justify-center border border-rule bg-ground text-ink hover:bg-ink hover:text-ground md:flex ${dir === 1 ? 'right-4' : 'left-4'} ${hidden ? 'md:invisible' : ''}`}
    >
      <ArrowIcon left={dir === -1} />
    </button>
  )
}

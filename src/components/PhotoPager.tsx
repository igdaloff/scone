import { useState, type ReactNode } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc } from '../lib/api'
import { openable } from '../lib/openable'
import { RevealImage } from './Collage'

type Props = {
  /** First page: the collage (desktop). Without one, every photo is its own full-size page from the start (phones). */
  collage?: ReactNode
  photos: PlacePhoto[]
  /** Vibe photo indexes shown as full-size pages (after the collage, if there is one). */
  order: number[]
  alt: string
  /** Load the lead photo ahead of everything else (the first card), when there is no collage to do it. */
  priority?: boolean
  /** Tap a full-size page to open it in the viewer (position in `order`, and the page's element to morph from). */
  onOpen?: (position: number, from: HTMLElement) => void
}

/**
 * Horizontal, snap-scrolling pages: the collage first (desktop), then each room photo full-bleed.
 * With a single photo the collage already shows it full-size, so there are no extra pages.
 * On phones there is no collage, since splitting a small card makes every room smaller: one photo fills the card,
 * with a dot per photo. The pager sits inside the sideways card strip, Airbnb-style: swiping on the photos pages them,
 * and once on the last (or first) page the next swipe carries on to the neighbouring place.
 */
export function PhotoPager({ collage, photos, order, alt, priority = false, onOpen }: Props) {
  const pages = collage ? (order.length > 1 ? order : []) : order
  const total = pages.length + (collage ? 1 : 0)
  const [page, setPage] = useState(0)
  return (
    <div className="relative h-full w-full">
      <div
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden md:overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {collage && <div className="h-full w-full shrink-0 snap-start snap-always">{collage}</div>}
        {pages.map((i, n) => (
          <div
            key={i}
            data-photo-page={n}
            {...openable(onOpen && ((el) => onOpen(n, el)))}
            className={`h-full w-full shrink-0 snap-start snap-always ${onOpen ? 'cursor-zoom-in' : ''}`}
          >
            <RevealImage
              src={photoSrc(photos[i].name, 1600)}
              alt={alt}
              loading={!collage && n === 0 ? 'eager' : 'lazy'}
              priority={priority && !collage && n === 0}
            />
          </div>
        ))}
      </div>
      {!collage && total > 1 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-3 flex justify-center gap-1.5">
          {Array.from({ length: total }, (_, n) => (
            <span key={n} className={`size-[7px] rounded-full shadow-[0_0_3px_rgb(0_0_0/0.45)] ${n === page ? 'bg-white' : 'bg-white/50'}`} />
          ))}
        </div>
      )}
    </div>
  )
}

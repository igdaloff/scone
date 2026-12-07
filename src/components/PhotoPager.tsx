import type { ReactNode } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc, streetViewSrc, type StreetView } from '../lib/api'
import { openable } from '../lib/openable'
import { RevealImage } from './Collage'

type Props = {
  /** First page: the collage, unchanged. */
  collage: ReactNode
  photos: PlacePhoto[]
  /** Vibe photo indexes shown as full-size pages after the collage. */
  order: number[]
  alt: string
  /** Street View aimed at the entrance: one more page after the room photos. */
  street?: StreetView | null
  /** Tap a full-size page to open it in the viewer (position in `order`; order.length is the street). */
  onOpen?: (position: number) => void
}

/**
 * Horizontal, snap-scrolling pages: the collage first, then each room photo full-bleed.
 * With a single photo the collage already shows it full-size, so there are no extra pages.
 * On phones this sits inside the sideways card strip, Airbnb-style: swiping on the photos pages them, and once on the
 * last (or first) page the next swipe carries on to the neighbouring place (the browser chains a new gesture at the end).
 */
export function PhotoPager({ collage, photos, order, street, alt, onOpen }: Props) {
  const pages = order.length > 1 ? order : []
  return (
    <div
      className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden md:overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="h-full w-full shrink-0 snap-start snap-always">{collage}</div>
      {pages.map((i, n) => (
        <div
          key={i}
          {...openable(onOpen && (() => onOpen(n)))}
          className={`h-full w-full shrink-0 snap-start snap-always ${onOpen ? 'cursor-zoom-in' : ''}`}
        >
          <RevealImage src={photoSrc(photos[i].name, 1600)} alt={alt} loading="lazy" />
        </div>
      ))}
      {street && (
        <div className="relative h-full w-full shrink-0 snap-start snap-always">
          <StreetPage street={street} alt={alt.replace(/^Inside /, 'The street outside ')} onOpen={onOpen && (() => onOpen(order.length))} />
        </div>
      )}
    </div>
  )
}

/** Street View aimed at the entrance, tagged so it doesn't read as a room photo. */
export function StreetPage({ street, alt, onOpen, note }: { street: StreetView; alt: string; onOpen?: () => void; note?: string }) {
  return (
    <div {...openable(onOpen)} className={`relative h-full w-full ${onOpen ? 'cursor-zoom-in' : ''}`}>
      <RevealImage src={streetViewSrc(street)} alt={alt} loading="lazy" />
      <span className="pointer-events-none absolute bottom-3 left-3 bg-ground/85 px-2 py-1 text-xs text-ink">
        {note ? `street · ${note}` : 'street'}
      </span>
    </div>
  )
}

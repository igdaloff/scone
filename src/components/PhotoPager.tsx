import type { ReactNode } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc } from '../lib/api'
import { openable } from '../lib/openable'
import { RevealImage } from './Collage'

type Props = {
  /** First page: the collage, unchanged. */
  collage: ReactNode
  photos: PlacePhoto[]
  /** Vibe photo indexes shown as full-size pages after the collage. */
  order: number[]
  alt: string
  /** Tap a full-size page to open it in the viewer (position in `order`, and the page's element to morph from). */
  onOpen?: (position: number, from: HTMLElement) => void
}

/**
 * Horizontal, snap-scrolling pages: the collage first, then each room photo full-bleed.
 * With a single photo the collage already shows it full-size, so there are no extra pages.
 * On phones this sits inside the sideways card strip, Airbnb-style: swiping on the photos pages them, and once on the
 * last (or first) page the next swipe carries on to the neighbouring place (the browser chains a new gesture at the end).
 */
export function PhotoPager({ collage, photos, order, alt, onOpen }: Props) {
  const pages = order.length > 1 ? order : []
  return (
    <div
      className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden md:overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="h-full w-full shrink-0 snap-start snap-always">{collage}</div>
      {pages.map((i, n) => (
        <div
          key={i}
          data-photo-page={n}
          {...openable(onOpen && ((el) => onOpen(n, el)))}
          className={`h-full w-full shrink-0 snap-start snap-always ${onOpen ? 'cursor-zoom-in' : ''}`}
        >
          <RevealImage src={photoSrc(photos[i].name, 1600)} alt={alt} loading="lazy" />
        </div>
      ))}
    </div>
  )
}

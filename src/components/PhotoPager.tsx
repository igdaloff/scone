import { forwardRef, useState, type ReactNode } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc } from '../lib/api'

type Props = {
  /** First page: the collage, unchanged. */
  collage: ReactNode
  photos: PlacePhoto[]
  /** Vibe photo indexes shown as full-size pages after the collage. */
  order: number[]
  alt: string
  onPage: (page: number) => void
}

/**
 * Horizontal, snap-scrolling pages: the collage first, then each room photo full-bleed.
 * With a single photo the collage already shows it full-size, so there are no extra pages.
 * On phones, sideways swipes move between restaurants, so these pages change only via the dots there.
 */
export const PhotoPager = forwardRef<HTMLDivElement, Props>(function PhotoPager({ collage, photos, order, alt, onPage }, ref) {
  const pages = order.length > 1 ? order : []
  return (
    <div
      ref={ref}
      onScroll={(e) => {
        const el = e.currentTarget
        onPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
      }}
      className="flex h-full w-full snap-x snap-mandatory overflow-x-hidden overflow-y-hidden md:overflow-x-auto md:overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="h-full w-full shrink-0 snap-start snap-always">{collage}</div>
      {pages.map((i) => (
        <div key={i} className="h-full w-full shrink-0 snap-start snap-always bg-sunk">
          <PageImage src={photoSrc(photos[i].name, 1600)} alt={alt} />
        </div>
      ))}
    </div>
  )
})

function PageImage({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
    />
  )
}

/** Small page marks; clickable so mouse users (no sideways wheel) can page too. */
export function PagerDots({ count, page, onSelect }: { count: number; page: number; onSelect: (page: number) => void }) {
  if (count < 2) return null
  return (
    <div className="flex items-center" role="tablist" aria-label="Photos">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={i === page}
          aria-label={i === 0 ? 'Collage' : `Photo ${i}`}
          onClick={() => onSelect(i)}
          className="flex size-6 items-center justify-center"
        >
          <span className={`block size-2 border border-ink ${i === page ? 'bg-ink' : 'bg-transparent'}`} />
        </button>
      ))}
    </div>
  )
}

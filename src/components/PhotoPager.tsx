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
      className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="h-full w-full shrink-0 snap-start snap-always">{collage}</div>
      {pages.map((i) => (
        <div key={i} className="h-full w-full shrink-0 snap-start snap-always bg-stone-900">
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

/** Small page dots; clickable so mouse users (no sideways wheel) can page too. */
export function PagerDots({ count, page, onSelect }: { count: number; page: number; onSelect: (page: number) => void }) {
  if (count < 2) return null
  return (
    <div className="mb-3 flex items-center gap-1.5" role="tablist" aria-label="Photos">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          role="tab"
          aria-selected={i === page}
          aria-label={i === 0 ? 'Collage' : `Photo ${i}`}
          onClick={() => onSelect(i)}
          className="flex h-5 items-center px-0.5"
        >
          <span className={`block h-1.5 rounded-full transition-all ${i === page ? 'w-4 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'}`} />
        </button>
      ))}
    </div>
  )
}

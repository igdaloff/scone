import { useState } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc } from '../lib/api'
import { openable } from '../lib/openable'
import { MAX_COLLAGE, TALL, WIDE } from './collageTemplates'

const CELLS = 'abcdef'

type Props = {
  photos: PlacePhoto[]
  /** Indexes into `photos`, hero first. */
  order: number[]
  tall: boolean
  alt: string
  /** Load the lead photo ahead of everything else (the first card). */
  priority?: boolean
  /** Tap a photo to open it full-screen (position in `order`, and the photo's element to morph from). */
  onOpen?: (position: number, from: HTMLElement) => void
}

/** Flush photo collage: no gaps, borders or rounding; every image covers its cell. */
export function Collage({ photos, order, tall, alt, priority = false, onOpen }: Props) {
  const shown = order.slice(0, MAX_COLLAGE)
  const n = shown.length
  if (n === 0) return null
  const t = (tall ? TALL : WIDE)[n]

  return (
    <div
      className="grid h-full w-full"
      style={{
        gridTemplateAreas: t.areas.map((r) => `"${r}"`).join(' '),
        gridTemplateColumns: t.cols,
        gridTemplateRows: t.rows,
      }}
    >
      {shown.map((photoIndex, i) => (
        <CollageImage
          key={photoIndex}
          src={photoSrc(photos[photoIndex].name, i === 0 ? 1400 : 800)}
          area={CELLS[i]}
          alt={i === 0 ? alt : ''}
          eager={i === 0}
          priority={priority && i === 0}
          position={i}
          onOpen={onOpen && ((el) => onOpen(i, el))}
        />
      ))}
    </div>
  )
}

function CollageImage({
  src,
  area,
  alt,
  eager,
  priority,
  position,
  onOpen,
}: {
  src: string
  area: string
  alt: string
  eager: boolean
  priority: boolean
  position: number
  onOpen?: (el: HTMLElement) => void
}) {
  return (
    <div
      className={`relative min-h-0 min-w-0 overflow-hidden ${onOpen ? 'cursor-zoom-in' : ''}`}
      style={{ gridArea: area }}
      data-photo-tile={position}
      {...openable(onOpen)}
    >
      <RevealImage src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} priority={priority} />
    </div>
  )
}

/**
 * A photo that waits on a still surface, then resolves in from soft focus once it has decoded.
 * Shared by the collage and the full-size pages.
 */
export function RevealImage({
  src,
  alt,
  loading,
  priority = false,
  fit = 'cover',
}: {
  src: string
  alt: string
  loading: 'eager' | 'lazy'
  priority?: boolean
  /** cover fills the cell (cards); contain shows the whole photo (full-screen viewer). */
  fit?: 'cover' | 'contain'
}) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className={`h-full w-full overflow-hidden ${loaded ? (fit === 'cover' ? 'bg-sunk' : '') : fit === 'cover' ? 'loading-still' : ''}`}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        // A cached image can finish before React attaches onLoad; catch it on mount.
        ref={(el) => {
          if (el?.complete && el.naturalWidth > 0 && !loaded) setLoaded(true)
        }}
        onLoad={() => setLoaded(true)}
        className={`reveal-image h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'} ${loaded ? 'is-loaded' : ''}`}
      />
    </div>
  )
}

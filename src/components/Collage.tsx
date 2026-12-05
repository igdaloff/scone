import { useState } from 'react'
import type { PlacePhoto } from '../../shared/types'
import { photoSrc } from '../lib/api'
import { MAX_COLLAGE, TALL, WIDE } from './collageTemplates'

const CELLS = 'abcdef'

type Props = {
  photos: PlacePhoto[]
  /** Indexes into `photos`, hero first. */
  order: number[]
  tall: boolean
  alt: string
}

/** Flush photo collage: no gaps, borders or rounding; every image covers its cell. */
export function Collage({ photos, order, tall, alt }: Props) {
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
        />
      ))}
    </div>
  )
}

function CollageImage({ src, area, alt, eager }: { src: string; area: string; alt: string; eager: boolean }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="relative min-h-0 min-w-0 overflow-hidden bg-stone-900" style={{ gridArea: area }}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        onLoad={() => setLoaded(true)}
        className={`h-full w-full object-cover transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  )
}

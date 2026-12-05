import { useEffect, useRef, useState } from 'react'
import { vibeOrder, type PhotoLabel } from '../../shared/labels'
import type { AuthorAttribution, Place } from '../../shared/types'
import { classifyPlace } from '../lib/api'
import { Collage } from './Collage'
import { PagerDots, PhotoPager } from './PhotoPager'
import { MAX_COLLAGE } from './collageTemplates'

const PRICE: Record<string, string> = {
  PRICE_LEVEL_INEXPENSIVE: '€',
  PRICE_LEVEL_MODERATE: '€€',
  PRICE_LEVEL_EXPENSIVE: '€€€',
  PRICE_LEVEL_VERY_EXPENSIVE: '€€€€',
}

type Props = {
  place: Place
  labels: PhotoLabel[] | undefined
  tall: boolean
  active: boolean
  onLabels: (id: string, labels: PhotoLabel[]) => void
  onHover: (id: string | null) => void
}

export function PlaceCard({ place, labels, tall, active, onLabels, onHover }: Props) {
  const ref = useRef<HTMLElement>(null)
  const pagerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)

  // Label photos once the card is within ~1.5 screens, so places without room photos drop out before you reach them.
  useEffect(() => {
    if (labels) return
    const el = ref.current
    if (!el) return
    let cancelled = false
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        classifyPlace(place)
          .then((r) => !cancelled && onLabels(place.id, r.labels))
          .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
      },
      { rootMargin: '150% 0px' },
    )
    io.observe(el)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [place, labels, onLabels])

  const photos = place.photos ?? []
  const order = labels ? vibeOrder(labels).slice(0, MAX_COLLAGE) : []
  const credits = uniqueAuthors(order.map((i) => photos[i]?.authorAttributions ?? []).flat())
  const name = place.displayName?.text ?? 'Unnamed'

  return (
    <article
      ref={ref}
      id={`place-${place.id}`}
      data-place-id={place.id}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
      className={`relative h-[100svh] w-full snap-start snap-always overflow-hidden bg-stone-900 md:h-[86vh] md:snap-align-none ${
        active ? 'md:outline md:outline-2 md:-outline-offset-2 md:outline-amber-400' : ''
      }`}
    >
      {labels && order.length > 0 ? (
        <PhotoPager
          ref={pagerRef}
          collage={<Collage photos={photos} order={order} tall={tall} alt={`Inside ${name}`} />}
          photos={photos}
          order={order}
          alt={`Inside ${name}`}
          onPage={setPage}
        />
      ) : labels ? (
        <div className="flex h-full flex-col items-center justify-center gap-1 bg-stone-900 p-8 text-center">
          <p className="text-stone-300">No room photos</p>
          <p className="text-sm text-stone-500">Google only has food, drink or menu photos for this place.</p>
        </div>
      ) : error ? (
        <div className="flex h-full items-center justify-center text-sm text-stone-500">Photos unavailable</div>
      ) : (
        <Placeholder />
      )}
      <Overlay
        place={place}
        name={name}
        credits={credits}
        dots={
          <PagerDots
            count={order.length > 1 ? order.length + 1 : 0}
            page={page}
            onSelect={(i) => {
              const el = pagerRef.current
              el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
            }}
          />
        }
      />
    </article>
  )
}

/** Neutral blurred placeholder; never shows unlabelled photos (they could be food). */
function Placeholder() {
  return (
    <div className="grid h-full w-full grid-cols-[2fr_1fr] grid-rows-2" aria-label="Loading photos">
      <div className="row-span-2 animate-pulse bg-stone-800/80 blur-sm" />
      <div className="animate-pulse bg-stone-800/60 blur-sm" />
      <div className="animate-pulse bg-stone-800/40 blur-sm" />
    </div>
  )
}

function Overlay({ place, name, credits, dots }: { place: Place; name: string; credits: AuthorAttribution[]; dots?: React.ReactNode }) {
  const [showCredits, setShowCredits] = useState(false)
  const street = place.shortFormattedAddress?.split(',').slice(0, 2).join(',')
  const details = [place.priceLevel ? PRICE[place.priceLevel] : null, street].filter(Boolean)

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-24 md:px-8 md:pb-7">
      <div className="pointer-events-auto flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-4">
        <div className="min-w-0">
          {dots}
          <h2 className="text-2xl font-semibold leading-tight tracking-tight text-white drop-shadow md:text-4xl">{name}</h2>
          {(place.rating !== undefined || place.userRatingCount !== undefined) && (
            <p className="mt-1.5 text-base font-semibold text-white drop-shadow md:text-xl">
              {place.rating !== undefined && <span className="text-amber-300">★</span>}
              {place.rating !== undefined && ` ${place.rating.toFixed(1)}`}
              {place.rating !== undefined && place.userRatingCount !== undefined && ' · '}
              {place.userRatingCount !== undefined && `${place.userRatingCount.toLocaleString('en-US')} reviews`}
            </p>
          )}
          {details.length > 0 && <p className="mt-0.5 text-sm text-stone-300 md:text-base">{details.join(' · ')}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {credits.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCredits((v) => !v)}
              aria-expanded={showCredits}
              aria-label="Photo credits"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-sm text-white backdrop-blur hover:bg-white/25"
            >
              i
            </button>
          )}
          {place.googleMapsUri && (
            <a
              href={place.googleMapsUri}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-200"
            >
              Open in Maps ↗
            </a>
          )}
        </div>
      </div>
      {credits.length > 0 && (
        <p className={`pointer-events-auto mt-2 text-[11px] text-stone-300/80 ${showCredits ? '' : 'truncate'}`}>
          Photos:{' '}
          {credits.map((a, i) => (
            <span key={a.uri ?? a.displayName ?? i}>
              {i > 0 && ', '}
              {a.uri ? (
                <a href={a.uri} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                  {a.displayName ?? 'Google user'}
                </a>
              ) : (
                (a.displayName ?? 'Google user')
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

function uniqueAuthors(list: AuthorAttribution[]): AuthorAttribution[] {
  const seen = new Set<string>()
  return list.filter((a) => {
    const k = a.uri ?? a.displayName ?? ''
    if (!k || seen.has(k)) return false
    seen.add(k)
    return true
  })
}

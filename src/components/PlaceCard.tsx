import { useEffect, useRef, useState } from 'react'
import { vibeOrder, type PhotoLabel } from '../../shared/labels'
import type { AuthorAttribution, Place } from '../../shared/types'
import { classifyPlace } from '../lib/api'
import { kindLabel } from '../lib/kinds'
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
  /** The first card in the feed: its lead photo loads ahead of everything else. */
  first?: boolean
  /** Phone-only controls shown in the entry's last row (search, map). */
  actions?: React.ReactNode
  onLabels: (id: string, labels: PhotoLabel[]) => void
  onHover: (id: string | null) => void
}

export function PlaceCard({ place, labels, tall, first = false, actions, onLabels, onHover }: Props) {
  const ref = useRef<HTMLElement>(null)
  const pagerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)

  // Label photos once the card is within ~1.5 screens (sideways on phones, down the feed on desktop), so places without room photos drop out before you reach them.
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
      { rootMargin: '150%' },
    )
    io.observe(el)
    return () => {
      cancelled = true
      io.disconnect()
    }
  }, [place, labels, onLabels])

  const photos = place.photos ?? []
  const order = labels ? vibeOrder(labels).slice(0, MAX_COLLAGE) : []
  // Google requires photographer credits wherever a Places photo is shown.
  const credits = uniqueAuthors(order.map((i) => photos[i]?.authorAttributions ?? []).flat())
  // Google names often carry a tagline after " | " (e.g. "Fuddìa Palermo | Aperitivi e gusto siciliano"); the entry shows the name.
  const name = (place.displayName?.text ?? 'Unnamed').split(' | ')[0].trim()

  return (
    <article
      ref={ref}
      id={`place-${place.id}`}
      data-place-id={place.id}
      onMouseEnter={() => onHover(place.id)}
      onMouseLeave={() => onHover(null)}
      className="relative flex h-full w-full shrink-0 snap-start snap-always flex-col bg-ground md:h-[86vh] md:border-b md:border-rule"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden bg-sunk">
        {labels && order.length > 0 ? (
          <PhotoPager
            ref={pagerRef}
            collage={<Collage photos={photos} order={order} tall={tall} alt={`Inside ${name}`} priority={first} />}
            photos={photos}
            order={order}
            alt={`Inside ${name}`}
            onPage={setPage}
          />
        ) : labels ? (
          <Note>No room photos. Only food on file for this one.</Note>
        ) : error ? (
          <Note>Photos didn’t load.</Note>
        ) : (
          <PhotoPlaceholder note />
        )}
      </div>
      <Entry
        place={place}
        name={name}
        credits={credits}
        actions={actions}
        dots={
          order.length > 1 && (
          <PagerDots
            count={order.length > 1 ? order.length + 1 : 0}
            page={page}
            onSelect={(i) => {
              const el = pagerRef.current
              el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
            }}
          />
          )
        }
      />
    </article>
  )
}

/**
 * Stand-in for the photos while they're sorted: the collage's shape (one large cell, two small) under a slow sheen.
 * Never shows unlabelled photos, since they could be food. With `note`, a quiet line appears if sorting takes a while
 * (a place nobody has opened before takes 2–3s).
 */
export function PhotoPlaceholder({ note = false }: { note?: boolean }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setSlow(true), 1200)
    return () => clearTimeout(t)
  }, [note])
  return (
    <div className="relative h-full w-full" role="img" aria-label="Loading photos">
      <div className="grid h-full w-full grid-cols-2 grid-rows-[2fr_1fr] gap-px bg-ground md:grid-cols-[2fr_1fr] md:grid-rows-2">
        <div className="loading-sheen col-span-2 md:col-span-1 md:row-span-2" />
        <div className="loading-sheen" />
        <div className="loading-sheen" />
      </div>
      {note && (
        <p
          className={`absolute bottom-3 left-4 text-xs text-muted transition-opacity duration-500 md:bottom-4 md:left-5 ${slow ? 'opacity-100' : 'opacity-0'}`}
        >
          Looking past the food…
        </p>
      )}
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="flex h-full items-center justify-center p-8 text-center text-[15px] text-muted">{children}</p>
}

/** The directory entry under the photos: the name and street link to the place in Google Maps; one notes line. */
function Entry({
  place,
  name,
  credits,
  dots,
  actions,
}: {
  place: Place
  name: string
  credits: AuthorAttribution[]
  dots?: React.ReactNode
  actions?: React.ReactNode
}) {
  const kind = kindLabel(place.primaryType)
  const href = place.googleMapsUri
  const street = place.shortFormattedAddress?.split(',').slice(0, 2).join(',')
  const notes = [
    place.rating !== undefined ? `★ ${place.rating.toFixed(1)}` : null,
    place.userRatingCount !== undefined ? place.userRatingCount.toLocaleString('en-US') : null,
    place.priceLevel ? PRICE[place.priceLevel] : null,
  ].filter((n): n is string => Boolean(n))
  const link = (children: React.ReactNode) =>
    href ? (
      <a href={href} target="_blank" rel="noreferrer" className="hover:underline">
        {children}
      </a>
    ) : (
      children
    )

  return (
    <div className="relative shrink-0 border-t border-rule px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 md:px-8 md:pb-6 md:pt-5">
      <div className="absolute right-4 top-3 md:right-7 md:top-4">{dots}</div>
      <h2 className={`place-name ${dots ? 'pr-20' : ''}`}>{link(name)}</h2>
      {/* Each note moves to the next line as a unit (so a house number never strands), but still breaks inside if it is longer than a whole line. */}
      <p className="mt-2.5 text-[15px] leading-snug tabular-nums [text-wrap:pretty] md:text-base">
        <span className="whitespace-nowrap text-muted">{kind}</span>
        {notes.map((n) => (
          <span key={n}>
            {' · '}
            <span className="inline-block max-w-full align-top [overflow-wrap:anywhere]">{n}</span>
          </span>
        ))}
        {street && (
          <span>
            {' · '}
            <span className="inline-block max-w-full align-top [overflow-wrap:anywhere]">{link(street)}</span>
          </span>
        )}
      </p>
      {(credits.length > 0 || actions) && (
        <div className="mt-4 flex items-end justify-between gap-4">
          <Credits credits={credits} />
          {actions && <div className="flex shrink-0 gap-2 md:hidden">{actions}</div>}
        </div>
      )}
    </div>
  )
}

/** Small muted photo credits; tap to show them all, with links to each photographer. */
function Credits({ credits }: { credits: AuthorAttribution[] }) {
  const [open, setOpen] = useState(false)
  if (credits.length === 0) return <span />
  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      className={`min-w-0 text-left text-xs text-muted ${open ? '' : 'truncate'}`}
    >
      photos:{' '}
      {credits.map((a, i) => (
        <span key={a.uri ?? a.displayName ?? i}>
          {i > 0 && ', '}
          {open && a.uri ? (
            <a href={a.uri} target="_blank" rel="noreferrer" className="underline" onClick={(e) => e.stopPropagation()}>
              {a.displayName ?? 'Google user'}
            </a>
          ) : (
            (a.displayName ?? 'Google user')
          )}
        </span>
      ))}
    </button>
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

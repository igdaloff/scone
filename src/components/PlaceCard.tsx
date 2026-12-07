import { useCallback, useEffect, useRef, useState } from 'react'
import { vibeOrder, type PhotoLabel } from '../../shared/labels'
import type { AuthorAttribution, Place } from '../../shared/types'
import { classifyPlace } from '../lib/api'
import { closingSoon } from '../lib/hours'
import { kindLabel } from '../lib/kinds'
import { morphPhoto } from '../lib/photoMorph'
import { priceLabel } from '../lib/price'
import { Collage } from './Collage'
import { PhotoPager } from './PhotoPager'
import { PhotoViewer } from './PhotoViewer'
import { MAX_COLLAGE } from './collageTemplates'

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
  const [error, setError] = useState<string | null>(null)
  /** Bumped by "try again" to ask for the labels once more. */
  const [attempt, setAttempt] = useState(0)
  /** Position in `order` open in the full-screen viewer, or null. */
  const [viewing, setViewing] = useState<number | null>(null)
  // Opening and closing morph the photo between its card tile and the viewer where the browser can (see photoMorph).
  const openViewer = useCallback(
    (position: number, from: HTMLElement) =>
      morphPhoto(
        from.querySelector('img'),
        () => setViewing(position),
        () => [document.querySelector<HTMLImageElement>(`[data-viewer-photo="${position}"] img`)],
      ),
    [],
  )
  const closeViewer = useCallback(
    (position: number) =>
      morphPhoto(
        document.querySelector<HTMLImageElement>(`[data-viewer-photo="${position}"] img`),
        () => setViewing(null),
        // Back to the tile or full-size page showing that photo, whichever is on screen.
        () => [
          ref.current?.querySelector<HTMLImageElement>(`[data-photo-page="${position}"] img`),
          ref.current?.querySelector<HTMLImageElement>(`[data-photo-tile="${position}"] img`),
        ],
      ),
    [],
  )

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
  }, [place, labels, onLabels, attempt])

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
            collage={<Collage photos={photos} order={order} tall={tall} alt={`Inside ${name}`} priority={first} onOpen={openViewer} />}
            photos={photos}
            order={order}
            alt={`Inside ${name}`}
            onOpen={openViewer}
          />
        ) : labels ? (
          <Note>No room photos. Only food on file for this one.</Note>
        ) : error ? (
          <Note>
            The photos didn’t load.
            <button
              type="button"
              onClick={() => {
                setError(null)
                setAttempt((n) => n + 1)
              }}
              className="mt-4 h-11 border border-rule px-5 text-sm text-ink hover:bg-ink hover:text-ground"
            >
              try again
            </button>
          </Note>
        ) : (
          <PhotoPlaceholder />
        )}
      </div>
      <Entry
        place={place}
        name={name}
        credits={credits}
        actions={actions}
      />
      {viewing !== null && <PhotoViewer photos={photos} order={order} start={viewing} name={name} onClose={closeViewer} />}
    </article>
  )
}

/** Stand-in for the photos while they're sorted: the collage's shape (one large cell, two small), still (or breathing on the first skeleton cards). Never shows unlabelled photos, since they could be food. */
export function PhotoPlaceholder({ breathing = false }: { breathing?: boolean }) {
  const cell = breathing ? 'loading-breathe' : 'loading-still'
  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-[2fr_1fr] gap-px bg-ground md:grid-cols-[2fr_1fr] md:grid-rows-2" role="img" aria-label="Loading photos">
      <div className={`${cell} col-span-2 md:col-span-1 md:row-span-2`} />
      <div className={cell} />
      <div className={cell} />
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full flex-col items-center justify-center p-8 text-center text-[15px] text-muted">{children}</div>
}

/** The directory entry under the photos: the name and street link to the place in Google Maps; one notes line. */
function Entry({
  place,
  name,
  credits,
  actions,
}: {
  place: Place
  name: string
  credits: AuthorAttribution[]
  actions?: React.ReactNode
}) {
  const now = useNow()
  const kind = kindLabel(place.primaryType)
  const href = place.googleMapsUri
  const street = place.shortFormattedAddress?.split(',').slice(0, 2).join(',')
  const notes = [
    place.rating !== undefined ? `★ ${place.rating.toFixed(1)}` : null,
    place.userRatingCount !== undefined ? place.userRatingCount.toLocaleString('en-US') : null,
    priceLabel(place.priceLevel, place.postalAddress?.regionCode),
    closingSoon(place, now),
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
      <h2 className="place-name">{link(name)}</h2>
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
      {/* Always one line tall: credits arrive once the photos are sorted (as the card nears the screen), and an
          appearing row would shrink the photos above and make the card jump. */}
      <div className="mt-4 flex min-h-4 items-end justify-between gap-4">
        <Credits credits={credits} />
        {actions && <div className="flex shrink-0 gap-2 md:hidden">{actions}</div>}
      </div>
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
      className={`min-w-0 text-left text-xs leading-4 text-muted ${open ? '' : 'truncate'}`}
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

/** The current time, refreshed every minute, so "closes 21:30" appears as closing time nears. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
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

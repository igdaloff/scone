import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { boundsAround, distanceM, nearlySameArea } from '../shared/geo'
import { isVibe, type PhotoLabel } from '../shared/labels'
import { type Bounds, type GeocodeResult, type Place } from '../shared/types'
import { PhotoPlaceholder, PlaceCard } from './components/PlaceCard'
import { PlacesMap } from './components/PlacesMap'
import { SearchBox } from './components/SearchBox'
import { SettingsDrawer } from './components/SettingsDrawer'
import { geocode, getConfig, searchPlaces } from './lib/api'
import { centerVisible, visiblePadding } from './lib/mapView'
import { findStart, type StartPoint } from './lib/startLocation'
import { loadSettings, saveSettings, toFilters, type Settings } from './lib/settings'
import { useIsDesktop } from './lib/useMediaQuery'

type Status = 'idle' | 'loading' | 'done' | 'error'

export default function App() {
  const isDesktop = useIsDesktop()
  const [mapsKey, setMapsKey] = useState<string | null | undefined>(undefined)
  const [places, setPlaces] = useState<Place[]>([])
  const [labels, setLabels] = useState<Record<string, PhotoLabel[]>>({})
  // Starts as loading: the first search goes out straight away, so the cards show their skeletons from the first paint.
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const mapRef = useRef<google.maps.Map | null>(null)
  /** Set after a typed search already searched the new area, so the map's next idle doesn't search it again. */
  const skipNextIdle = useRef(false)
  const onMap = useCallback((m: google.maps.Map | null) => {
    mapRef.current = m
  }, [])
  const inflight = useRef<AbortController | null>(null)
  const feedRef = useRef<HTMLElement>(null)
  // Width of the feed's scrollbar (0 with overlay scrollbars, ~15px with always-visible ones),
  // so floating buttons sit beside it rather than on top of it.
  const [scrollbarW, setScrollbarW] = useState(0)
  useEffect(() => {
    const el = feedRef.current
    if (!el) return
    const measure = () => setScrollbarW(el.offsetWidth - el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const lastBounds = useRef<Bounds | null>(null)
  /** The area the current results came from, so the map settling over the same area doesn't search (and re-render) again. */
  const searchedBounds = useRef<Bounds | null>(null)
  const settingsRef = useRef(settings)

  const runSearch = useCallback(async (bounds: Bounds) => {
    lastBounds.current = bounds
    searchedBounds.current = bounds
    inflight.current?.abort()
    const ctrl = new AbortController()
    inflight.current = ctrl
    setStatus('loading')
    setError(null)
    try {
      const res = await searchPlaces(bounds, toFilters(settingsRef.current), ctrl.signal)
      setPlaces(res.places)
      setStatus('done')
      feedRef.current?.scrollTo({ top: 0, left: 0 })
    } catch (e) {
      if (ctrl.signal.aborted) return
      setError(e instanceof Error ? e.message : String(e))
      setStatus('error')
      // The message sits at the start of the list; bring it into view (the browser would otherwise keep the old card there).
      requestAnimationFrame(() => feedRef.current?.scrollTo({ top: 0, left: 0 }))
    }
  }, [])

  useEffect(() => {
    getConfig()
      .then((c) => setMapsKey(c.mapsKey))
      .catch(() => setMapsKey(null))
  }, [])

  // Open where the visitor is (the browser asks on first visit), or in Palermo if they don't allow it.
  // The search goes out as soon as the start point is known, without waiting for the map to load and settle;
  // the map's first settle then only records its bounds (see onMapSettled).
  const [start, setStart] = useState<StartPoint | null>(null)
  useEffect(() => {
    let alive = true
    findStart((late) => {
      // Location allowed after the app had already opened in Palermo: move there and search.
      runSearch(boundsAround(late, INITIAL_HALF_SIZE_M))
      const map = mapRef.current
      if (map) {
        skipNextIdle.current = true
        setTimeout(() => (skipNextIdle.current = false), 3000)
        map.setZoom(15)
        centerVisible(map, late.latitude, late.longitude)
      }
    }).then((p) => {
      if (!alive) return
      setStart(p)
      runSearch(boundsAround(p, INITIAL_HALF_SIZE_M))
    })
    return () => {
      alive = false
    }
  }, [runSearch])

  useEffect(() => {
    settingsRef.current = settings
    saveSettings(settings)
  }, [settings])

  // Re-search the current area shortly after the filters stop changing (sliders fire on every step).
  // Only on a real change: the first search already went out on load.
  const filterKey = `${settings.minRating}|${settings.minReviews}|${settings.maxReviews}|${settings.openNow}`
  const searchedKey = useRef(filterKey)
  useEffect(() => {
    if (filterKey === searchedKey.current) return
    const t = setTimeout(() => {
      searchedKey.current = filterKey
      if (lastBounds.current) runSearch(lastBounds.current)
    }, 500)
    return () => clearTimeout(t)
  }, [filterKey, runSearch])

  // Back online after a failed search: try it again without being asked.
  useEffect(() => {
    if (status !== 'error') return
    const retry = () => lastBounds.current && runSearch(lastBounds.current)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [status, runSearch])

  const onLabels = useCallback((id: string, l: PhotoLabel[]) => setLabels((prev) => ({ ...prev, [id]: l })), [])

  // Places whose photos turned out to have no room shots drop out of the feed and the map.
  const visible = useMemo(
    () => (settings.showNoVibe ? places : places.filter((p) => !labels[p.id] || labels[p.id].some(isVibe))),
    [places, labels, settings.showNoVibe],
  )

  const onBoundsIdle = useCallback(
    (b: Bounds, force = false) => {
      if (skipNextIdle.current) {
        skipNextIdle.current = false
        lastBounds.current = b
        return
      }
      if (!force && searchedBounds.current && nearlySameArea(searchedBounds.current, b)) {
        lastBounds.current = b
        return
      }
      runSearch(b)
    },
    [runSearch],
  )

  // The map's own first settle (and its re-centre on phones) shouldn't search again; just remember the real bounds.
  const onMapSettled = useCallback((b: Bounds) => {
    lastBounds.current = b
  }, [])

  /** Typed search: move the map to the place; the map's idle event then refreshes the feed. */
  const searchPlace = async (query: string): Promise<string | null> => {
    let found: GeocodeResult
    try {
      found = await geocode(query, lastBounds.current)
    } catch (e) {
      return e instanceof Error ? e.message : String(e)
    }
    const vp = found.viewport
    // Small viewports (a single café) would zoom in too far; show the neighbourhood around it instead.
    const small = !vp || distanceM(vp.low, vp.high) < 1500
    const target: Bounds = small
      ? boundsAround(found.location, 800)
      : { south: vp.low.latitude, west: vp.low.longitude, north: vp.high.latitude, east: vp.high.longitude }

    const map = mapRef.current
    if (map) {
      skipNextIdle.current = true
      // If the map doesn't move (already there), don't leave the flag set to swallow a later pan.
      setTimeout(() => (skipNextIdle.current = false), 3000)
      if (small) {
        map.setZoom(16)
        centerVisible(map, found.location.latitude, found.location.longitude)
      } else {
        map.fitBounds(target, visiblePadding(map))
      }
    }
    // Search the new area directly rather than waiting for the map to settle.
    runSearch(target)
    return null
  }

  /** Pin tapped: bring that place's card into view (sideways on phones, down the feed on desktop). */
  const goToPlace = (id: string) => {
    setActiveId(id)
    const el = document.getElementById(`place-${id}`)
    if (!el) return
    if (isDesktop) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else feedRef.current?.scrollTo({ left: el.offsetLeft - PHONE_INSET_PX, behavior: 'smooth' })
  }

  // Phones: the card in view is the active place; its pin lights up and the map glides to centre it above the cards.
  const shownIndex = useRef(-1)
  const onFeedScroll = () => {
    const feed = feedRef.current
    if (isDesktop || !feed) return
    // Each step is one card plus the gap; the next card peeks in at the right edge.
    const step = (feed.firstElementChild as HTMLElement | null)?.offsetWidth ?? feed.clientWidth
    const i = Math.round(feed.scrollLeft / Math.max(1, step + PHONE_GAP_PX))
    if (i === shownIndex.current) return
    shownIndex.current = i
    const place = visible[i]
    if (!place) return
    setActiveId(place.id)
    const map = mapRef.current
    const loc = place.location
    if (map && loc) {
      // Following a card shouldn't re-search the area and reset the cards.
      skipNextIdle.current = true
      setTimeout(() => (skipNextIdle.current = false), 3000)
      centerVisible(map, loc.latitude, loc.longitude, true)
    }
  }
  useEffect(() => {
    shownIndex.current = -1
  }, [places])

  // Light up the first place's pin when results arrive (or when the first place drops out for having no room photos),
  // unless a place still in the list is already lit.
  const firstId = visible[0]?.id
  useEffect(() => {
    if (!firstId) return
    setActiveId((current) => (current && visible.some((p) => p.id === current) ? current : firstId))
    shownIndex.current = 0
    // Only when the first place changes; `visible` is read for the check above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstId])

  return (
    <div className="relative flex h-full overflow-hidden bg-ground text-ink [--sheet:50svh] md:flex-row">
      {/* Map: the whole screen on phones (the cards float over its lower half), a narrow column on desktop. */}
      <div className="absolute inset-0 md:relative md:inset-auto md:h-full md:w-[28%] md:max-w-[480px] md:shrink-0 md:border-r md:border-rule">
        <SearchBox onSearch={searchPlace} className="absolute left-3 right-[4.125rem] top-[max(0.75rem,env(safe-area-inset-top))] z-10 md:inset-x-4 md:top-4" />
        {mapsKey && start ? (
          <PlacesMap
            apiKey={mapsKey}
            center={start}
            places={visible}
            activeId={activeId}
            onBoundsIdle={onBoundsIdle}
            onSettled={onMapSettled}
            onPinClick={goToPlace}
            onPinHover={setActiveId}
            onMap={onMap}
          />
        ) : (
          // While the map loads, a plain ground (no text over it; the cards are already loading on top).
          <div className="h-full bg-ground md:bg-sunk">
            {mapsKey === null && (
              <p className="p-6 pt-20 text-center text-sm text-muted">No map key set (GOOGLE_MAPS_BROWSER_KEY).</p>
            )}
          </div>
        )}
      </div>

      {/* Restaurants: on phones, inset cards float over the map and swipe sideways, one per swipe, with the next one peeking in;
          the strip below them (bottom-7, outside the scroller so the map gets touches there) keeps Google's logo and terms visible.
          The scroller must take touches itself: with pointer-events off, phone browsers hand the swipe to the map. On desktop, a vertical feed beside the map. */}
      <main
        ref={feedRef}
        onScroll={onFeedScroll}
        data-map-cover
        className="absolute inset-x-0 bottom-7 z-10 flex h-[calc(var(--sheet)-1.75rem)] snap-x snap-mandatory scroll-px-5 gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain px-5 [scrollbar-width:none] *:shadow-[0_10px_30px_var(--lift)] md:static md:block md:h-full md:min-w-0 md:flex-1 md:snap-y md:gap-0 md:overflow-x-hidden md:overflow-y-auto md:overscroll-contain md:bg-ground md:px-0 md:[scrollbar-width:auto] md:*:shadow-none"
      >
        {status === 'loading' && visible.length === 0 && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}
        {status === 'error' && (
          <Message
            action={
              <button
                type="button"
                onClick={() => lastBounds.current && runSearch(lastBounds.current)}
                className="h-11 border border-rule px-5 text-sm text-ink hover:bg-ink hover:text-ground"
              >
                try again
              </button>
            }
          >
            {error}
          </Message>
        )}
        {status === 'done' && visible.length === 0 && (
          <Message>
            Empty street. Try the next one over, or{' '}
            <button type="button" onClick={() => setSettingsOpen(true)} className="text-ink underline">
              loosen the filters
            </button>
            .
          </Message>
        )}
        {visible.map((p, i) => (
          <PlaceCard
            key={p.id}
            first={i === 0}
            place={p}
            labels={labels[p.id]}
            tall={false}
            onLabels={onLabels}
            onHover={setActiveId}
          />
        ))}
      </main>

      {/* No visible count; screen readers still hear search progress. */}
      <p className="sr-only" aria-live="polite">
        {status === 'loading' ? 'Searching…' : status === 'done' ? `${visible.length} places` : ''}
      </p>

      {/* Gear sits on its own, 12px from the top and from the right edge of the visible area (left of any scrollbar). */}
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Settings"
        style={{ right: `calc(0.75rem + ${scrollbarW}px)` }}
        className="fixed top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex size-[42px] items-center justify-center border border-rule bg-ground text-ink hover:bg-ink hover:text-ground"
      >
        <GearIcon />
      </button>

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

/** Phones: cards sit 20px in from each side with an 8px gap (px-5, gap-2 on the feed). */
const PHONE_INSET_PX = 20
const PHONE_GAP_PX = 8

/** Roughly what the default first search covers (map at zoom 15 around the centre). */
const INITIAL_HALF_SIZE_M = 1000

/** A card-shaped stand-in while the first results arrive: the photo area plus lines where the name and notes go. */
function SkeletonCard() {
  return (
    <div aria-hidden="true" className="relative flex h-full w-full shrink-0 snap-start flex-col bg-ground md:h-[86vh] md:border-b md:border-rule">
      <div className="min-h-0 flex-1">
        <PhotoPlaceholder breathing />
      </div>
      <div className="absolute inset-x-0 bottom-0 px-5 pb-4 md:relative md:shrink-0 md:border-t md:border-rule md:px-8 md:pb-6 md:pt-5">
        <div className="loading-breathe h-5 w-2/3 max-w-72 md:h-6" />
        <div className="loading-breathe mt-3.5 h-3.5 w-11/12 max-w-96" />
        <div className="loading-breathe mt-5 h-2.5 w-1/3 max-w-40" />
      </div>
    </div>
  )
}

function Message({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex h-full w-full shrink-0 snap-start snap-always flex-col items-center justify-center gap-4 bg-ground p-8 md:h-[86vh] text-center text-[15px] text-muted">
      <p className="max-w-80 text-balance">{children}</p>
      {action}
    </div>
  )
}

function GearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

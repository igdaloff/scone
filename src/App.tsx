import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { boundsAround, distanceM } from '../shared/geo'
import { isVibe, type PhotoLabel } from '../shared/labels'
import { DEFAULT_CENTER, type Bounds, type GeocodeResult, type Place } from '../shared/types'
import { PlaceCard } from './components/PlaceCard'
import { PlacesMap } from './components/PlacesMap'
import { SearchBox } from './components/SearchBox'
import { SettingsDrawer } from './components/SettingsDrawer'
import { geocode, getConfig, searchPlaces } from './lib/api'
import { loadSettings, saveSettings, toFilters, type Settings } from './lib/settings'
import { useIsDesktop } from './lib/useMediaQuery'

type Status = 'idle' | 'loading' | 'done' | 'error'

export default function App() {
  const isDesktop = useIsDesktop()
  const [mapsKey, setMapsKey] = useState<string | null | undefined>(undefined)
  const [places, setPlaces] = useState<Place[]>([])
  const [labels, setLabels] = useState<Record<string, PhotoLabel[]>>({})
  const [status, setStatus] = useState<Status>('idle')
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
  const settingsRef = useRef(settings)

  const runSearch = useCallback(async (bounds: Bounds) => {
    lastBounds.current = bounds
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
    }
  }, [])

  useEffect(() => {
    getConfig()
      .then((c) => setMapsKey(c.mapsKey))
      .catch(() => setMapsKey(null))
  }, [])

  // With no map key, search a fixed area around the default centre.
  useEffect(() => {
    if (mapsKey === null) runSearch(boundsAround(DEFAULT_CENTER, 1200))
  }, [mapsKey, runSearch])

  useEffect(() => {
    settingsRef.current = settings
    saveSettings(settings)
  }, [settings])

  // Re-search the current area shortly after the filters stop changing (sliders fire on every step).
  // Before the first search there are no bounds yet, so this does nothing on load.
  const filterKey = `${settings.minRating}|${settings.minReviews}|${settings.maxReviews}|${settings.openNow}`
  useEffect(() => {
    const t = setTimeout(() => lastBounds.current && runSearch(lastBounds.current), 500)
    return () => clearTimeout(t)
  }, [filterKey, runSearch])

  const onLabels = useCallback((id: string, l: PhotoLabel[]) => setLabels((prev) => ({ ...prev, [id]: l })), [])

  // Places whose photos turned out to have no room shots drop out of the feed and the map.
  const visible = useMemo(
    () => (settings.showNoVibe ? places : places.filter((p) => !labels[p.id] || labels[p.id].some(isVibe))),
    [places, labels, settings.showNoVibe],
  )

  const onBoundsIdle = useCallback(
    (b: Bounds) => {
      if (skipNextIdle.current) {
        skipNextIdle.current = false
        lastBounds.current = b
        return
      }
      runSearch(b)
    },
    [runSearch],
  )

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
        map.setCenter({ lat: found.location.latitude, lng: found.location.longitude })
        map.setZoom(16)
      } else {
        map.fitBounds(target, 0)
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
    else feedRef.current?.scrollTo({ left: el.offsetLeft, behavior: 'smooth' })
  }

  // Phones: the card in view is the active place; its pin lights up, and the map follows if the pin is near an edge or off screen.
  const shownIndex = useRef(-1)
  const onFeedScroll = () => {
    const feed = feedRef.current
    if (isDesktop || !feed) return
    const i = Math.round(feed.scrollLeft / Math.max(1, feed.clientWidth))
    if (i === shownIndex.current) return
    shownIndex.current = i
    const place = visible[i]
    if (!place) return
    setActiveId(place.id)
    const map = mapRef.current
    const loc = place.location
    if (map && loc && !insideComfortably(map, loc.latitude, loc.longitude)) {
      // Following a card shouldn't re-search the area and reset the cards.
      skipNextIdle.current = true
      setTimeout(() => (skipNextIdle.current = false), 3000)
      map.panTo({ lat: loc.latitude, lng: loc.longitude })
    }
  }
  useEffect(() => {
    shownIndex.current = -1
  }, [places])

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-ground text-ink md:flex-row">
      {/* Map: the top half on phones, a narrow column on desktop. */}
      <div className="relative h-[50svh] shrink-0 border-b border-rule md:h-full md:w-[28%] md:max-w-[480px] md:border-b-0 md:border-r">
        <SearchBox onSearch={searchPlace} className="absolute left-3 right-[3.75rem] top-3 z-10 md:inset-x-4 md:top-4" />
        {mapsKey ? (
          <PlacesMap
            apiKey={mapsKey}
            places={visible}
            activeId={activeId}
            onBoundsIdle={onBoundsIdle}
            onPinClick={goToPlace}
            onPinHover={setActiveId}
            onMap={onMap}
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-sunk p-6 text-center text-sm text-muted">
            {mapsKey === undefined ? 'Unfolding the map…' : 'No map key set (GOOGLE_MAPS_BROWSER_KEY).'}
          </div>
        )}
      </div>

      {/* Restaurants: swipe sideways on phones, one per swipe; a vertical feed on desktop. */}
      <main
        ref={feedRef}
        onScroll={onFeedScroll}
        className="relative z-10 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain bg-ground [scrollbar-width:none] md:block md:h-full md:snap-y md:overflow-x-hidden md:overflow-y-auto md:overscroll-contain md:[scrollbar-width:auto]"
      >
        {status === 'loading' && visible.length === 0 && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}
        {status === 'error' && (
          <Message>Lost the signal ({error}). Move the map or try again.</Message>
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
        {visible.map((p) => (
          <PlaceCard
            key={p.id}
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
        className="fixed top-3 z-30 flex h-9 w-9 items-center justify-center border border-rule bg-ground text-ink hover:bg-ink hover:text-ground"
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

/** True when a point sits inside the map's view with a margin (20% each side), away from the edges and controls. */
function insideComfortably(map: google.maps.Map, lat: number, lng: number): boolean {
  const b = map.getBounds()
  if (!b) return true
  const ne = b.getNorthEast()
  const sw = b.getSouthWest()
  const padLat = (ne.lat() - sw.lat()) * 0.2
  const padLng = (ne.lng() - sw.lng()) * 0.2
  return lat < ne.lat() - padLat && lat > sw.lat() + padLat && lng < ne.lng() - padLng && lng > sw.lng() + padLng
}

function SkeletonCard() {
  return <div className="h-full w-full shrink-0 animate-pulse bg-sunk md:h-[86vh] md:border-b md:border-ground" />
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="flex h-full w-full shrink-0 items-center justify-center p-8 text-center text-[15px] text-muted">{children}</p>
}

function GearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

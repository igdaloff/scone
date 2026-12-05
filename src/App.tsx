import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { boundsAround, distanceM } from '../shared/geo'
import { isVibe, type PhotoLabel } from '../shared/labels'
import { DEFAULT_CENTER, type Bounds, type GeocodeResult, type Place } from '../shared/types'
import { PlaceCard } from './components/PlaceCard'
import { PlacesMap } from './components/PlacesMap'
import { SearchBox, SearchIcon } from './components/SearchBox'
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
  const [mapOpen, setMapOpen] = useState(false)
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [phoneSearchOpen, setPhoneSearchOpen] = useState(false)
  const mapRef = useRef<google.maps.Map | null>(null)
  /** Set after a typed search already searched the new area, so the map's next idle doesn't search it again. */
  const skipNextIdle = useRef(false)
  const onMap = useCallback((m: google.maps.Map | null) => {
    mapRef.current = m
  }, [])
  const inflight = useRef<AbortController | null>(null)
  const feedRef = useRef<HTMLElement>(null)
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
      feedRef.current?.scrollTo({ top: 0 })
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
  const filterKey = `${settings.minRating}|${settings.minReviews}|${settings.maxReviews}`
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

  const goToPlace = (id: string) => {
    setActiveId(id)
    setMapOpen(false)
    requestAnimationFrame(() =>
      document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: isDesktop ? 'smooth' : 'auto', block: 'start' }),
    )
  }

  return (
    <div className="relative h-full overflow-hidden bg-stone-950 md:flex">
      {/* Map: a narrow column on desktop; on phones it sits behind the feed until toggled. */}
      <div
        className={`fixed inset-0 md:relative md:inset-auto md:h-full md:w-[28%] md:max-w-[480px] md:shrink-0 ${
          mapOpen ? 'z-20' : 'z-0'
        }`}
      >
        <SearchBox onSearch={searchPlace} className="absolute inset-x-4 top-4 z-10 hidden md:block" />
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
          <div className="flex h-full items-center justify-center bg-stone-900 p-6 text-center text-sm text-stone-500">
            {mapsKey === undefined ? 'Loading map…' : 'Map unavailable: GOOGLE_MAPS_BROWSER_KEY is not set.'}
          </div>
        )}
      </div>

      <main
        ref={feedRef}
        className={`relative z-10 h-full snap-y snap-mandatory overflow-y-auto overscroll-contain bg-stone-950 md:flex-1 md:snap-none ${
          mapOpen ? 'pointer-events-none invisible md:pointer-events-auto md:visible' : ''
        }`}
      >
        {status === 'loading' && visible.length === 0 && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}
        {status === 'error' && (
          <Message>Something went wrong loading restaurants ({error}). Try moving the map or reloading.</Message>
        )}
        {status === 'done' && visible.length === 0 && (
          <Message>
            No places here match. Zoom out to widen the area, or{' '}
            <button type="button" onClick={() => setSettingsOpen(true)} className="underline underline-offset-4">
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
            tall={!isDesktop}
            active={activeId === p.id}
            onLabels={onLabels}
            onHover={setActiveId}
          />
        ))}
      </main>

      {/* Floating chrome */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between p-3 pr-[3.75rem] md:left-[min(28%,480px)]">
        <p className="pointer-events-auto flex h-9 items-center rounded-full bg-black/55 px-3 text-sm font-semibold tracking-tight text-white backdrop-blur">
          Scone
          <span className="ml-2 font-normal text-stone-300" aria-live="polite">
            {status === 'loading' ? 'searching…' : status === 'done' ? `${visible.length} places` : ''}
          </span>
        </p>
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhoneSearchOpen(true)}
            aria-label="Search a place"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 backdrop-blur md:hidden"
          >
            <SearchIcon />
          </button>
          <button
            type="button"
            onClick={() => setMapOpen((v) => !v)}
            className="h-9 rounded-full bg-black/55 px-4 text-sm text-white backdrop-blur md:hidden"
          >
            {mapOpen ? 'List' : 'Map'}
          </button>
        </div>
      </div>

      {/* Gear sits on its own, the same distance (12px) from the top and right edges of the window. */}
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Settings"
        className="fixed right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/70"
      >
        <GearIcon />
      </button>

      {phoneSearchOpen && (
        <div className="fixed inset-x-0 top-0 z-40 flex items-start gap-2 bg-gradient-to-b from-black/70 to-transparent p-3 pb-8 md:hidden">
          <SearchBox
            onSearch={searchPlace}
            autoFocus
            onDone={() => setPhoneSearchOpen(false)}
            className="flex-1"
          />
          <button
            type="button"
            onClick={() => setPhoneSearchOpen(false)}
            className="mt-1 rounded-full px-2 py-1.5 text-sm text-white"
          >
            Cancel
          </button>
        </div>
      )}

      <SettingsDrawer
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  )
}

function SkeletonCard() {
  return <div className="h-[100svh] w-full animate-pulse border-b border-stone-950 bg-stone-900 md:h-[86vh]" />
}

function Message({ children }: { children: React.ReactNode }) {
  return <p className="flex h-full items-center justify-center p-8 text-center text-stone-400">{children}</p>
}

function GearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  )
}

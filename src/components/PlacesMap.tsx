import { AdvancedMarker, APIProvider, Map, Pin, useMap, type MapEvent } from '@vis.gl/react-google-maps'
import { useEffect, useRef, useState } from 'react'
import type { Bounds, LatLng, Place } from '../../shared/types'
import { centerVisible, coveredPx } from '../lib/mapView'
import { useMediaQuery } from '../lib/useMediaQuery'

type Props = {
  apiKey: string
  /** Where the map opens. */
  center: LatLng
  places: Place[]
  activeId: string | null
  /** The map stopped moving (`force` when the visitor pressed "search this area"). */
  onBoundsIdle: (b: Bounds, force?: boolean) => void
  /** The map's first settle after loading (and its re-centre on phones): the area is already searched, so only report the bounds. */
  onSettled?: (b: Bounds) => void
  onPinClick: (id: string) => void
  onPinHover: (id: string | null) => void
  /** Receives the google.maps.Map once it exists, so the app can move it (e.g. after a typed search). */
  onMap?: (map: google.maps.Map | null) => void
}

function MapHandle({ onMap }: { onMap?: (map: google.maps.Map | null) => void }) {
  const map = useMap()
  useEffect(() => {
    onMap?.(map)
    return () => onMap?.(null)
  }, [map, onMap])
  return null
}

const DEBOUNCE_MS = 600

// Pin takes literal colours, so read the ink and the ground from index.css for the current appearance
// (light by day, dark at night); `dark` is only there so the read happens again when the phone switches.
function paletteColour(name: string, dark: boolean) {
  const fallbacks: Record<string, [string, string]> = {
    '--ink': ['#111111', '#f2f2f2'],
    '--ground': ['#ffffff', '#000000'],
    '--tint': ['#007aff', '#0a84ff'],
  }
  const fallback = fallbacks[name]?.[dark ? 1 : 0] ?? '#888888'
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

type Fix = { lat: number; lng: number; accuracy: number }

/**
 * "You are here": a locate button plus the familiar blue dot.
 * The first tap asks for permission and centres the map on you (which searches there).
 * If permission was already granted on an earlier visit, the dot shows without asking.
 */
function useUserLocation() {
  const [fix, setFix] = useState<Fix | null>(null)
  const [error, setError] = useState<string | null>(null)
  const watchId = useRef<number | null>(null)
  const onFirstFix = useRef<((f: Fix) => void) | null>(null)

  const start = (then?: (f: Fix) => void) => {
    if (!('geolocation' in navigator)) {
      setError('No location on this device.')
      return
    }
    onFirstFix.current = then ?? null
    if (watchId.current !== null) {
      if (fix && then) then(fix)
      onFirstFix.current = fix ? null : onFirstFix.current
      return
    }
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const f = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }
        setFix(f)
        setError(null)
        onFirstFix.current?.(f)
        onFirstFix.current = null
      },
      (e) => {
        setError(e.code === e.PERMISSION_DENIED ? 'Location is off for this site.' : 'Couldn’t find you just now.')
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
        watchId.current = null
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 },
    )
  }

  // Show the dot straight away when the visitor allowed location before.
  useEffect(() => {
    navigator.permissions
      ?.query({ name: 'geolocation' })
      .then((s) => s.state === 'granted' && start())
      .catch(() => {})
    return () => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    }
    // A one-time check on mount; start() is only called again from the locate button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Clear the error note after a few seconds.
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 4000)
    return () => clearTimeout(t)
  }, [error])

  return { fix, error, start }
}

function LocateControl({ location }: { location: ReturnType<typeof useUserLocation> }) {
  const map = useMap()
  const locate = () =>
    location.start((f) => {
      if (!map) return
      if ((map.getZoom() ?? 0) < 15) map.setZoom(16)
      centerVisible(map, f.lat, f.lng)
    })
  return (
    <div className="absolute bottom-[calc(var(--sheet)+0.75rem)] right-3 flex flex-col items-end gap-2 md:bottom-10 md:right-4">
      {location.error && (
        <p role="status" className="material rounded-lg px-2.5 py-1.5 text-[13px] text-ink">
          {location.error}
        </p>
      )}
      <button
        type="button"
        onClick={locate}
        aria-label="Show where I am"
        title="Show where I am"
        className="material flex size-11 items-center justify-center rounded-xl text-tint"
      >
        <LocateIcon />
      </button>
    </div>
  )
}

function LocateIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  )
}

export function PlacesMap({ apiKey, center, places, activeId, onBoundsIdle, onSettled, onPinClick, onPinHover, onMap }: Props) {
  const dark = useMediaQuery('(prefers-color-scheme: dark)')
  const INK = paletteColour('--ink', dark)
  const GROUND = paletteColour('--ground', dark)
  const TINT = paletteColour('--tint', dark)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastBounds = useRef<Bounds | null>(null)
  const location = useUserLocation()
  // Maps-style: a pan or zoom by hand doesn't refresh the feed by itself; it offers "Search this area" instead.
  // Moves the app makes (a typed place, locate) still search on their own.
  const userMoving = useRef(false)
  const [stale, setStale] = useState(false)
  const markUserMove = () => {
    userMoving.current = true
  }

  // The first idle after loading is the map settling on the default area, which the app has already searched.
  // On phones it also re-centres the default point in the visible strip (not behind the cards), which settles once more.
  const settles = useRef(-1)
  const handleIdle = (ev: MapEvent) => {
    if (settles.current === -1) {
      // Only re-centre when cards cover part of the map; a no-op setCenter can still fire another idle.
      const c = ev.map.getCenter()
      const moved = c && coveredPx(ev.map) > 0 ? centerVisible(ev.map, c.lat(), c.lng()) : false
      settles.current = moved ? 2 : 1
    }
    const b = ev.map.getBounds()
    if (!b) return
    const ne = b.getNorthEast()
    const sw = b.getSouthWest()
    lastBounds.current = { north: ne.lat(), east: ne.lng(), south: sw.lat(), west: sw.lng() }
    if (settles.current > 0) {
      settles.current--
      onSettled?.(lastBounds.current)
      return
    }
    clearTimeout(timer.current)
    if (userMoving.current) {
      userMoving.current = false
      onSettled?.(lastBounds.current)
      setStale(true)
      return
    }
    timer.current = setTimeout(() => {
      if (!lastBounds.current) return
      setStale(false)
      onBoundsIdle(lastBounds.current)
    }, DEBOUNCE_MS)
  }

  const searchNow = () => {
    clearTimeout(timer.current)
    setStale(false)
    if (lastBounds.current) onBoundsIdle(lastBounds.current, true)
  }

  return (
    <APIProvider apiKey={apiKey}>
      <div
        className="relative h-full w-full"
        onWheel={markUserMove}
        onTouchStart={(e) => e.touches.length > 1 && markUserMove()}
      >
        <Map
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: center.latitude, lng: center.longitude }}
          defaultZoom={15}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          colorScheme="FOLLOW_SYSTEM"
          onIdle={handleIdle}
          onDragstart={markUserMove}
          className="h-full w-full"
        >
          {places.map((p) =>
            p.location ? (
              <AdvancedMarker
                key={p.id}
                position={{ lat: p.location.latitude, lng: p.location.longitude }}
                title={p.displayName?.text}
                zIndex={activeId === p.id ? 1000 : undefined}
                onClick={() => onPinClick(p.id)}
                onMouseEnter={() => onPinHover(p.id)}
                onMouseLeave={() => onPinHover(null)}
              >
                {/* Classic pins: ink by default; the selected place takes the tint and grows, as selection does in Maps. */}
                <Pin
                  background={activeId === p.id ? TINT : INK}
                  borderColor={GROUND}
                  glyphColor={GROUND}
                  scale={activeId === p.id ? 1.3 : 0.9}
                />
              </AdvancedMarker>
            ) : null,
          )}
          {location.fix && (
            // The one blue in the app, by request: the familiar "you are here" dot.
            <AdvancedMarker position={{ lat: location.fix.lat, lng: location.fix.lng }} zIndex={2000} title="You are here">
              <span className="relative block size-4">
                <span className="absolute -inset-2 rounded-full bg-[#1a73e8]/25" aria-hidden="true" />
                <span className="absolute inset-0 rounded-full border-2 border-white bg-[#1a73e8] shadow-[0_1px_3px_rgba(0,0,0,0.5)]" />
              </span>
            </AdvancedMarker>
          )}
        </Map>
        <MapHandle onMap={onMap} />
        <LocateControl location={location} />
        {stale && (
          <button
            type="button"
            onClick={searchNow}
            className="material absolute bottom-[calc(var(--sheet)+0.75rem)] left-1/2 -translate-x-1/2 h-10 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold text-tint md:bottom-10"
          >
            Search this area
          </button>
        )}
      </div>
    </APIProvider>
  )
}

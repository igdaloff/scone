import { AdvancedMarker, APIProvider, Map, Pin, useMap, type MapEvent } from '@vis.gl/react-google-maps'
import { useEffect, useRef } from 'react'
import type { Bounds, Place } from '../../shared/types'
import { DEFAULT_CENTER } from '../../shared/types'

type Props = {
  apiKey: string
  places: Place[]
  activeId: string | null
  onBoundsIdle: (b: Bounds) => void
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

export function PlacesMap({ apiKey, places, activeId, onBoundsIdle, onPinClick, onPinHover, onMap }: Props) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastBounds = useRef<Bounds | null>(null)

  const handleIdle = (ev: MapEvent) => {
    const b = ev.map.getBounds()
    if (!b) return
    const ne = b.getNorthEast()
    const sw = b.getSouthWest()
    lastBounds.current = { north: ne.lat(), east: ne.lng(), south: sw.lat(), west: sw.lng() }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => lastBounds.current && onBoundsIdle(lastBounds.current), DEBOUNCE_MS)
  }

  const searchNow = () => {
    clearTimeout(timer.current)
    if (lastBounds.current) onBoundsIdle(lastBounds.current)
  }

  return (
    <APIProvider apiKey={apiKey}>
      <div className="relative h-full w-full">
        <Map
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: DEFAULT_CENTER.latitude, lng: DEFAULT_CENTER.longitude }}
          defaultZoom={15}
          gestureHandling="greedy"
          disableDefaultUI
          clickableIcons={false}
          colorScheme="DARK"
          onIdle={handleIdle}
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
                <Pin
                  background={activeId === p.id ? '#f59e0b' : '#e7e5e4'}
                  borderColor="#1c1917"
                  glyphColor="#1c1917"
                  scale={activeId === p.id ? 1.35 : 0.85}
                />
              </AdvancedMarker>
            ) : null,
          )}
        </Map>
        <MapHandle onMap={onMap} />
        <button
          type="button"
          onClick={searchNow}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-stone-950/85 px-4 py-2 text-sm text-stone-100 shadow-lg backdrop-blur hover:bg-stone-900"
        >
          Search this area
        </button>
      </div>
    </APIProvider>
  )
}

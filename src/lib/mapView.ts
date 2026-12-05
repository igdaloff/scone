/**
 * On phones the place cards float over the bottom of the map, so the part of the map you can
 * actually see is the strip between the search bar and the top of the cards. These helpers
 * centre things in that strip instead of in the middle of the whole map.
 */

/** Height of the search bar row at the top of the map (12px inset + 42px field). */
const TOP_CHROME_PX = 54

/** Pixels at the bottom of the map hidden behind the cards (0 on desktop, where they sit side by side). */
export function coveredPx(map: google.maps.Map): number {
  const sheet = document.querySelector<HTMLElement>('[data-map-cover]')
  if (!sheet) return 0
  const m = map.getDiv().getBoundingClientRect()
  const s = sheet.getBoundingClientRect()
  if (s.left >= m.right - 1 || s.right <= m.left + 1) return 0
  return Math.max(0, m.bottom - s.top)
}

/** How far (in screen pixels) the map's centre must sit below a point for that point to look centred in the visible strip. */
function shiftPx(map: google.maps.Map): number {
  const cover = coveredPx(map)
  return cover > 0 ? (cover - TOP_CHROME_PX) / 2 : 0
}

/** Centre a point in the visible part of the map (animated when `smooth`). Returns true if that needed an offset. */
export function centerVisible(map: google.maps.Map, lat: number, lng: number, smooth = false): boolean {
  const shift = shiftPx(map)
  const proj = map.getProjection()
  const zoom = map.getZoom()
  let target: google.maps.LatLngLiteral | google.maps.LatLng = { lat, lng }
  if (shift && proj && zoom !== undefined) {
    const p = proj.fromLatLngToPoint(target)
    if (p) {
      const moved = proj.fromPointToLatLng(new google.maps.Point(p.x, p.y + shift / 2 ** zoom))
      if (moved) target = moved
    }
  }
  if (smooth) map.panTo(target)
  else map.setCenter(target)
  return target instanceof google.maps.LatLng
}

/** Padding for fitBounds so a whole area lands in the visible strip. */
export function visiblePadding(map: google.maps.Map): google.maps.Padding {
  const cover = coveredPx(map)
  return cover > 0 ? { top: TOP_CHROME_PX, bottom: cover, left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 }
}

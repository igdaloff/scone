const NAME_RE = /^places\/([A-Za-z0-9_-]+)\/photos\/[A-Za-z0-9_-]+$/

/** True if `name` is a Places photo resource name, optionally belonging to `placeId`. */
export function isPhotoName(name: unknown, placeId?: string): name is string {
  if (typeof name !== 'string' || name.length > 2000) return false
  const m = NAME_RE.exec(name)
  return !!m && (placeId === undefined || m[1] === placeId)
}

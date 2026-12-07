import { flushSync } from 'react-dom'

/**
 * Photo morph between a card and the full-screen viewer (View Transitions API).
 *
 * Only one image at a time carries the transition name: the photo being left before the update, the photo arriving
 * after it. Browsers without document.startViewTransition, and anyone who asks for reduced motion, get the plain
 * state change, exactly as before.
 */
const NAME = 'photo-morph'
/** How long to hold the old frame while the arriving photo loads, before morphing anyway. */
const DECODE_WAIT_MS = 400

export function canMorph(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

type Img = HTMLImageElement | null | undefined

/**
 * Run `update` (a React state change) so the photo `from` morphs into the first of the photos `to()` lists that is on
 * screen once the update has rendered. If none is, the photo fades out in place instead.
 */
export function morphPhoto(from: Img, update: () => void, to: () => Img[]) {
  if (!from || !canMorph() || !isShown(from)) {
    update()
    return
  }
  // The same photo at both ends, so the one on screen now gives the shape if the arriving one hasn't loaded yet.
  const ratio = from.naturalWidth > 0 ? from.naturalWidth / from.naturalHeight : 0
  let undoFrom = mark(from, ratio)
  let undoTo = () => {}
  const transition = document.startViewTransition(async () => {
    undoFrom()
    undoFrom = () => {}
    flushSync(update)
    const target = to().find((el) => el && isShown(el))
    if (target) {
      await decoded(target)
      undoTo = mark(target, ratio)
    }
  })
  transition.finished.finally(() => {
    undoFrom()
    undoTo()
  })
}

/**
 * Name the image for the transition, shrinking a contained photo's box to the photo itself (width / height `ratio`
 * when it hasn't loaded); returns the undo.
 */
function mark(img: HTMLImageElement, ratio: number): () => void {
  const loaded = img.complete && img.naturalWidth > 0
  const s = img.style
  if (loaded) ratio = img.naturalWidth / img.naturalHeight
  if (ratio > 0 && getComputedStyle(img).objectFit === 'contain') {
    // The viewer's image box fills the screen with the photo letterboxed inside; morph the photo, not the box.
    // Same pixels on screen, just a tighter box, so this is invisible.
    // Layout size, not the on-screen rect: a photo mid-reveal is still scaled up slightly.
    const r = { width: img.offsetWidth, height: img.offsetHeight }
    const w = Math.min(r.width, r.height * ratio)
    const h = w / ratio
    s.width = `${w}px`
    s.height = `${h}px`
    s.translate = `${(r.width - w) / 2}px ${(r.height - h) / 2}px`
  }
  // Show a decoded photo at once (no soft-focus reveal mid-morph).
  if (loaded) img.classList.add('is-morphing')
  s.viewTransitionName = NAME
  return () => {
    s.viewTransitionName = ''
    s.width = ''
    s.height = ''
    s.translate = ''
    img.classList.remove('is-morphing')
  }
}

/** Mostly on screen and not clipped away by a scrolling ancestor (e.g. a pager page scrolled out of view). */
function isShown(el: Element): boolean {
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return false
  let left = Math.max(r.left, 0)
  let top = Math.max(r.top, 0)
  let right = Math.min(r.right, window.innerWidth)
  let bottom = Math.min(r.bottom, window.innerHeight)
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p)
    if (o.overflowX === 'visible' && o.overflowY === 'visible') continue
    const c = p.getBoundingClientRect()
    left = Math.max(left, c.left)
    top = Math.max(top, c.top)
    right = Math.min(right, c.right)
    bottom = Math.min(bottom, c.bottom)
  }
  const seen = Math.max(0, right - left) * Math.max(0, bottom - top)
  return seen >= 0.5 * r.width * r.height
}

function decoded(img: HTMLImageElement): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve()
  return Promise.race([img.decode().catch(() => {}), new Promise<void>((r) => setTimeout(r, DECODE_WAIT_MS))])
}

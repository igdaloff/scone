import { useEffect } from 'react'

/**
 * While a dialog is open: make everything else on the page inert (no Tab into the map or feed, hidden from screen
 * readers, no clicks), and when it closes, put focus back where it was. Dialogs render into document.body and mark
 * their outermost element with data-modal; every other child of <body> is made inert, which also covers elements the
 * Google Maps script adds outside #root.
 */
export function useModal(open: boolean) {
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    const others = [...document.body.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement && !el.hasAttribute('data-modal') && !el.inert,
    )
    others.forEach((el) => (el.inert = true))
    return () => {
      others.forEach((el) => (el.inert = false))
      before?.focus?.()
    }
  }, [open])
}

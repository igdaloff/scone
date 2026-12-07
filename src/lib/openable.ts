import type React from 'react'

/** Props that make a photo cell open the viewer by click, Enter or Space. */
export function openable(onOpen?: (el: HTMLElement) => void) {
  if (!onOpen) return {}
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': 'Open photo full-screen',
    onClick: (e: React.MouseEvent<HTMLElement>) => onOpen(e.currentTarget),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onOpen(e.currentTarget)
      }
    },
  } as const
}

import type React from 'react'

/** Props that make a photo cell open the viewer by click, Enter or Space. */
export function openable(onOpen?: () => void) {
  if (!onOpen) return {}
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': 'Open photo full-screen',
    onClick: onOpen,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onOpen()
      }
    },
  } as const
}

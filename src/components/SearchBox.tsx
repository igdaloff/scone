import { useEffect, useRef, useState } from 'react'

type Props = {
  /** Resolves to an error message, or null on success. */
  onSearch: (query: string) => Promise<string | null>
  autoFocus?: boolean
  onDone?: () => void
  className?: string
}

export function SearchBox({ onSearch, autoFocus, onDone, className = '' }: Props) {
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const q = query.trim()
    if (!q || busy) return
    setBusy(true)
    setError(null)
    const err = await onSearch(q)
    setBusy(false)
    if (err) {
      setError(err)
    } else {
      inputRef.current?.blur()
      onDone?.()
    }
  }

  return (
    <form role="search" onSubmit={submit} className={className}>
      <div className="flex items-center gap-2 border border-rule bg-ground pl-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        <SearchIcon />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setError(null)
          }}
          onKeyDown={(e) => e.key === 'Escape' && onDone?.()}
          placeholder="a place, a street, a city"
          aria-label="Search a place"
          className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setError(null)
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center text-ink hover:text-muted"
          >
            <ClearIcon />
          </button>
        )}
        <button
          type="submit"
          disabled={busy || !query.trim()}
          aria-label={busy ? 'Finding' : 'Find'}
          className={`flex h-10 w-11 shrink-0 items-center justify-center border-l border-rule text-ink ${busy ? 'animate-pulse' : ''}`}
        >
          <ArrowIcon />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 border border-rule bg-ground px-3 py-2 text-sm text-ink">
          {error}
        </p>
      )}
    </form>
  )
}

/** Right arrow drawn like the gear and locate icons: 16px, 2px stroke, round caps. */
export function ArrowIcon({ left = false }: { left?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={left ? 'rotate-180' : undefined}
    >
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

/** Clear (×), drawn like the other icons: 16px, 2px stroke, round caps. */
function ClearIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-muted">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

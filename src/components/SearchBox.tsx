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
      <div className="flex items-center gap-2 rounded-full bg-stone-950/90 py-1 pl-4 pr-1 shadow-lg ring-1 ring-white/10 backdrop-blur focus-within:ring-amber-400/70">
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
          placeholder="Search a place or neighbourhood"
          aria-label="Search a place"
          className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-white placeholder:text-stone-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !query.trim()}
          className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-medium text-stone-900 disabled:opacity-40"
        >
          {busy ? '…' : 'Go'}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-stone-950/90 px-3 py-2 text-sm text-red-300 shadow-lg">
          {error}
        </p>
      )}
    </form>
  )
}

export function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0 text-stone-400">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * A text field that saves on leaving: what is typed stays here until `commit`
 * (or the field going away), so it is one write, and until then a change from
 * elsewhere does not overwrite it. Untouched, it follows `saved`.
 */
export function useDraft(saved: string, save: (value: string) => void) {
  const [draft, setDraft] = useState<string | null>(null)
  // Read by commit, which can run twice before a render (Enter, then blur).
  const pending = useRef<string | null>(null)

  function change(value: string | null) {
    pending.current = value
    setDraft(value)
  }

  function commit() {
    const value = pending.current
    if (value === null) return
    change(null)
    if (value !== saved) save(value)
  }

  const flush = useRef(commit)
  useLayoutEffect(() => { flush.current = commit })
  useEffect(() => () => flush.current(), [])

  return { value: draft ?? saved, dirty: draft !== null, change, commit, restore: () => change(null) }
}

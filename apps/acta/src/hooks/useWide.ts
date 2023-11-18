import { useEffect, useState } from 'react'

/** From here a task opens beside the list; below, in the dialog. */
const QUERY = '(min-width: 1280px)'

/** Whether the window has room for the panel. */
export function useWide(): boolean {
  const [wide, setWide] = useState(() => window.matchMedia?.(QUERY).matches ?? false)
  useEffect(() => {
    const query = window.matchMedia?.(QUERY)
    if (!query) return
    const update = () => {
      // Leaving the field saves what was typed before the panel gives way to the dialog.
      const focused = document.activeElement
      if (!query.matches && focused instanceof HTMLElement && focused.closest('.panel')) focused.blur()
      setWide(query.matches)
    }
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

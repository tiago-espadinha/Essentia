import { useCallback, useSyncExternalStore } from 'react'

/** One pane at a time, as folio.css draws it below 768 px. */
export const PHONE = '(width < 768px)'

/** Whether a media query matches now, following it as the window changes. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

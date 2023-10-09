import { useSyncExternalStore } from 'react'

const PHONE = '(max-width: 767px)'

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(PHONE)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

/** Whether the screen is a phone (below 768 px); false where the browser cannot say. */
export function useNarrow() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(PHONE).matches ?? false, () => false)
}

import { useSyncExternalStore } from 'react'

const PHONE = '(max-width: 767px)'

function subscribe(changed: () => void) {
  const query = window.matchMedia?.(PHONE)
  query?.addEventListener('change', changed)
  return () => query?.removeEventListener('change', changed)
}

/** Whether the page is at its phone width, for what CSS cannot change: a menu's items. */
export const usePhone = () => useSyncExternalStore(subscribe, () => window.matchMedia?.(PHONE).matches ?? false)

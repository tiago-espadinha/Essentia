import { useSyncExternalStore } from 'react'

const today = () => new Date().toDateString()

// A timer set for midnight can be late after the device sleeps, so coming back to the tab checks too.
function subscribe(onChange: () => void) {
  let timer = 0
  const waitForMidnight = () => {
    const now = new Date()
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
    timer = window.setTimeout(() => {
      onChange()
      waitForMidnight()
    }, midnight.getTime() - now.getTime())
  }
  waitForMidnight()
  document.addEventListener('visibilitychange', onChange)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', onChange)
  }
}

/** Midnight at the start of the device's own day, rendering again once the day changes. */
export function useToday(): Date {
  return new Date(useSyncExternalStore(subscribe, today))
}

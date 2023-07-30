/** Per user and app, so one device holds each account's own time; cleared with the account's data. */
const LAST_SYNCED_PREFIX = 'essentia-last-synced:'

const keyFor = (app: string, userId: string) => `${LAST_SYNCED_PREFIX}${app}:${userId}`

/** When this device last reached the account for an app, or null before any sync here. */
export function readLastSynced(app: string, userId: string, now = Date.now()): number | null {
  try {
    const value = Number(localStorage.getItem(keyFor(app, userId)))
    // A time in the future or not a time at all is not a sync this device made.
    return Number.isFinite(value) && value > 0 && value <= now ? value : null
  } catch {
    return null
  }
}

const listeners = new Set<() => void>()

/** For useSyncExternalStore: told when a sync's time is recorded in this tab. */
export function subscribeLastSynced(listener: () => void) {
  listeners.add(listener)
  // Another tab's sync or sign-out changes the same key.
  window.addEventListener('storage', listener)
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener) }
}

export function writeLastSynced(app: string, userId: string, at = Date.now()) {
  try {
    localStorage.setItem(keyFor(app, userId), String(at))
  } catch {
    // Storage is blocked: the sheet just keeps its state text.
  }
  listeners.forEach((listener) => listener())
}

export function clearLastSynced() {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(LAST_SYNCED_PREFIX)) localStorage.removeItem(key)
  } catch {
    // Storage is blocked: nothing was kept.
  }
  listeners.forEach((listener) => listener())
}

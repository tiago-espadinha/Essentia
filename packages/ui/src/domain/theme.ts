// One theme for the whole suite: every app shares the origin, so the choice
// stored here applies everywhere. Without a stored choice the system
// preference applies (tokens.css handles that case in CSS alone), so Match
// system is stored as no value at all.

export type Theme = 'light' | 'dark'
export type ThemeChoice = Theme | 'system'

export const THEME_KEY = 'essentia-theme'

const listeners = new Set<() => void>()
let watching = false

function darkQuery(): MediaQueryList | undefined {
  return window.matchMedia?.('(prefers-color-scheme: dark)')
}

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return isTheme(value) ? value : null
  } catch {
    return null
  }
}

function apply(choice: ThemeChoice): void {
  if (choice === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = choice
}

function notifyAll(): void {
  listeners.forEach((notify) => notify())
}

// The applied attribute is the source of truth: it holds the choice even when
// storage is unavailable and the choice could not be saved.
export function currentTheme(): Theme {
  const applied = document.documentElement.dataset.theme
  if (isTheme(applied)) return applied
  return readStoredTheme() ?? (darkQuery()?.matches ? 'dark' : 'light')
}

/** What was chosen, rather than what shows: no applied theme means Match system. */
export function currentThemeChoice(): ThemeChoice {
  const applied = document.documentElement.dataset.theme
  return isTheme(applied) ? applied : 'system'
}

/**
 * Call once before the first render so a stored choice applies immediately.
 * From then on a choice made in another tab or app reaches this page too.
 */
export function applyStoredTheme(): void {
  const stored = readStoredTheme()
  if (stored) apply(stored)
  if (watching) return
  watching = true
  window.addEventListener('storage', (event) => {
    // A null key means the storage was cleared, which leaves Match system.
    if (event.key !== THEME_KEY && event.key !== null) return
    try {
      if (event.storageArea !== localStorage) return
    } catch {
      return
    }
    apply(isTheme(event.newValue) ? event.newValue : 'system')
    notifyAll()
  })
}

/** Returns whether the choice could be saved beyond this page. */
export function setTheme(choice: ThemeChoice): boolean {
  apply(choice)
  let saved = true
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, choice)
  } catch {
    // Storage unavailable (private mode, blocked): the choice lasts this page only.
    saved = false
  }
  notifyAll()
  return saved
}

export function subscribeTheme(notify: () => void): () => void {
  const query = darkQuery()
  listeners.add(notify)
  query?.addEventListener('change', notify)
  return () => {
    listeners.delete(notify)
    query?.removeEventListener('change', notify)
  }
}

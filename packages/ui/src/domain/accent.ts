export const ACCENT_KEY = 'essentia-accent'
export const accents = ['cobalt', 'terracotta', 'violet'] as const
export type Accent = typeof accents[number]

/** Maps a stored or requested value onto a palette; 'blue' is the old name for Cobalt. */
export function resolveAccent(value: unknown): Accent {
  if (value === 'blue') return 'cobalt'
  return accents.includes(value as Accent) ? value as Accent : 'cobalt'
}

export function currentAccent(): Accent {
  return resolveAccent(document.documentElement.dataset.accent)
}

/** Returns whether the choice could be saved beyond this page. */
export function setAccent(accent: Accent): boolean {
  const value = resolveAccent(accent)
  document.documentElement.dataset.accent = value
  let saved = true
  try {
    localStorage.setItem(ACCENT_KEY, value)
  } catch {
    saved = false
  }
  window.dispatchEvent(new Event('essentia-accent-change'))
  return saved
}

export function subscribeAccent(notify: () => void): () => void {
  window.addEventListener('essentia-accent-change', notify)
  return () => window.removeEventListener('essentia-accent-change', notify)
}

import { useSyncExternalStore } from 'react'

export type Locale = 'en-GB' | 'pt-PT'
export const LOCALE_KEY = 'essentia-locale'

export function currentLocale(): Locale {
  return document.documentElement.lang === 'pt-PT' ? 'pt-PT' : 'en-GB'
}

export function subscribeLocale(notify: () => void): () => void {
  window.addEventListener('essentia-locale-change', notify)
  return () => window.removeEventListener('essentia-locale-change', notify)
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, currentLocale)
}

/** The document retains the selection even if the browser cannot save it. */
export function setLocale(locale: Locale): boolean {
  const value = locale === 'pt-PT' ? locale : 'en-GB'
  document.documentElement.lang = value
  let saved = true
  try {
    localStorage.setItem(LOCALE_KEY, value)
  } catch {
    saved = false
  }
  window.dispatchEvent(new Event('essentia-locale-change'))
  return saved
}

/** English templates are also the deterministic fallback for missing keys. */
export function createTranslator(messages: Record<string, string>) {
  return (message: string, values: Record<string, string | number> = {}): string => {
    const template = currentLocale() === 'pt-PT' && Object.hasOwn(messages, message) ? messages[message] ?? message : message
    return template.replace(/\{(\w+)\}/g, (match, key: string) =>
      Object.hasOwn(values, key) ? String(values[key]) : match)
  }
}

// Building an Intl formatter costs far more than using one, and a heatmap formats hundreds of
// cells per render, so formatters are kept by locale and options.
const formatters = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>()

function cached<F extends Intl.NumberFormat | Intl.DateTimeFormat>(kind: string, make: () => F, options: object | undefined): F {
  const key = `${kind}|${currentLocale()}|${JSON.stringify(options ?? {})}`
  let formatter = formatters.get(key)
  if (!formatter) formatters.set(key, (formatter = make()))
  return formatter as F
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return cached('number', () => new Intl.NumberFormat(currentLocale(), options), options).format(value)
}

export function formatDate(value: Date, options?: Intl.DateTimeFormatOptions): string {
  return cached('date', () => new Intl.DateTimeFormat(currentLocale(), options), options).format(value)
}

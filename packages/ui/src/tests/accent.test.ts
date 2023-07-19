import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCENT_KEY, currentAccent, resolveAccent, setAccent, subscribeAccent } from '../domain/accent'

const startup = readFileSync('../tokens/accent-init.js', 'utf8')

beforeEach(() => {
  vi.spyOn(window, 'addEventListener')
  localStorage.clear()
  delete document.documentElement.dataset.accent
})
afterEach(() => {
  for (const [name, listener] of vi.mocked(window.addEventListener).mock.calls) {
    if (name === 'storage') window.removeEventListener(name, listener)
  }
  vi.restoreAllMocks()
})

// The owner's table: stored value -> palette applied at startup and by the module.
const table: [string | null, string][] = [
  ['cobalt', 'cobalt'],
  ['blue', 'cobalt'],
  ['terracotta', 'terracotta'],
  ['violet', 'violet'],
  [null, 'cobalt'],
  ['', 'cobalt'],
  ['BLUE', 'cobalt'],
  ['Cobalt', 'cobalt'],
  ['unknown', 'cobalt'],
  ['{"accent":"blue"}', 'cobalt'],
  ['url(evil)', 'cobalt'],
]

describe('suite accent', () => {
  it.each(table)('startup script resolves stored %s to %s', (stored, expected) => {
    if (stored !== null) localStorage.setItem(ACCENT_KEY, stored)
    window.eval(startup)
    expect(document.documentElement.dataset.accent).toBe(expected)
    expect(currentAccent()).toBe(expected)
  })

  it.each(table)('module resolves %s to %s', (stored, expected) => {
    expect(resolveAccent(stored)).toBe(expected)
  })

  it('stores cobalt, never the old name, for a new choice', () => {
    expect(setAccent('blue' as never)).toBe(true)
    expect(localStorage.getItem(ACCENT_KEY)).toBe('cobalt')
    expect(currentAccent()).toBe('cobalt')
  })

  it.each(['cobalt', 'terracotta', 'violet'] as const)('applies and saves %s without changing other data', (accent) => {
    localStorage.setItem('essentia-theme', 'dark')
    localStorage.setItem('app-record', 'keep')
    expect(setAccent(accent)).toBe(true)
    expect(currentAccent()).toBe(accent)
    expect(localStorage.getItem(ACCENT_KEY)).toBe(accent)
    expect(localStorage.getItem('essentia-theme')).toBe('dark')
    expect(localStorage.getItem('app-record')).toBe('keep')
  })

  it('notifies until unsubscribed', () => {
    const notify = vi.fn()
    const unsubscribe = subscribeAccent(notify)
    setAccent('terracotta')
    expect(notify).toHaveBeenCalledTimes(1)
    unsubscribe()
    setAccent('violet')
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('retains page choice and reports failed persistence', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    expect(setAccent('violet')).toBe(false)
    expect(currentAccent()).toBe('violet')
  })

  it('applies saved choice in the standalone startup script', () => {
    localStorage.setItem(ACCENT_KEY, 'violet')
    window.eval(startup)
    expect(currentAccent()).toBe('violet')
  })

  it('startup tolerates blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => window.eval(startup)).not.toThrow()
    expect(document.documentElement.dataset.accent).toBe('cobalt')
  })

  it('receives cross-tab replacement, invalid value, removal and clear, ignoring other keys/areas', () => {
    window.eval(startup)
    const update = (key: string | null, newValue: string | null, storageArea: Storage = localStorage) => {
      window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea }))
    }
    update(ACCENT_KEY, 'violet')
    expect(currentAccent()).toBe('violet')
    update('other-key', 'terracotta')
    update(ACCENT_KEY, 'terracotta', sessionStorage)
    expect(currentAccent()).toBe('violet')
    update(ACCENT_KEY, 'invalid')
    expect(currentAccent()).toBe('cobalt')
    update(ACCENT_KEY, 'terracotta')
    update(ACCENT_KEY, 'blue')
    expect(document.documentElement.dataset.accent).toBe('cobalt')
    update(ACCENT_KEY, 'violet')
    update(ACCENT_KEY, null)
    expect(currentAccent()).toBe('cobalt')
    update(ACCENT_KEY, 'terracotta')
    update(null, null)
    expect(currentAccent()).toBe('cobalt')
  })
})

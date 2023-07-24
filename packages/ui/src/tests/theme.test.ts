import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_KEY, applyStoredTheme, currentTheme, currentThemeChoice, setTheme, subscribeTheme } from '../domain/theme'

function mockSystemDark(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  mockSystemDark(false)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('theme', () => {
  it('follows the system preference when nothing is stored', () => {
    expect(currentTheme()).toBe('light')
    mockSystemDark(true)
    expect(currentTheme()).toBe('dark')
  })

  it('stores the choice under the suite-wide key and applies it', () => {
    setTheme('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(currentTheme()).toBe('dark')
  })

  it('a stored choice wins over the system preference', () => {
    localStorage.setItem(THEME_KEY, 'light')
    mockSystemDark(true)
    expect(currentTheme()).toBe('light')
  })

  it('ignores an unknown stored value', () => {
    localStorage.setItem(THEME_KEY, 'sepia')
    expect(currentTheme()).toBe('light')
    applyStoredTheme()
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('applyStoredTheme sets data-theme only when a choice is stored', () => {
    applyStoredTheme()
    expect(document.documentElement.dataset.theme).toBeUndefined()
    localStorage.setItem(THEME_KEY, 'dark')
    applyStoredTheme()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('still works when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(currentTheme()).toBe('light')
    expect(() => setTheme('dark')).not.toThrow()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(currentTheme()).toBe('dark')
    setTheme('light')
    expect(currentTheme()).toBe('light')
  })

  it('notifies subscribers on change until they unsubscribe', () => {
    const notify = vi.fn()
    const unsubscribe = subscribeTheme(notify)
    setTheme('dark')
    expect(notify).toHaveBeenCalledTimes(1)
    unsubscribe()
    setTheme('light')
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('Match system forgets the stored choice and follows the system again', () => {
    setTheme('dark')
    expect(currentThemeChoice()).toBe('dark')
    expect(setTheme('system')).toBe(true)
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(currentThemeChoice()).toBe('system')
    expect(currentTheme()).toBe('light')
    mockSystemDark(true)
    expect(currentTheme()).toBe('dark')
  })

  it('reads the values stored before Match system existed as those choices', () => {
    for (const value of ['light', 'dark'] as const) {
      localStorage.setItem(THEME_KEY, value)
      applyStoredTheme()
      expect(currentThemeChoice()).toBe(value)
      delete document.documentElement.dataset.theme
    }
    localStorage.setItem(THEME_KEY, 'sepia')
    applyStoredTheme()
    expect(currentThemeChoice()).toBe('system')
  })

  it('reports a choice the browser could not save, and keeps it for this page', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    setTheme('dark')
    expect(setTheme('system')).toBe(false)
    expect(currentThemeChoice()).toBe('system')
  })

  it('takes up a choice made in another tab or app, and a cleared storage', () => {
    applyStoredTheme()
    const notify = vi.fn()
    const unsubscribe = subscribeTheme(notify)
    const change = (key: string | null, newValue: string | null) =>
      window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }))

    change(THEME_KEY, 'dark')
    expect(currentThemeChoice()).toBe('dark')
    change('essentia-accent', 'violet')
    expect(currentThemeChoice()).toBe('dark')
    change(THEME_KEY, null)
    expect(currentThemeChoice()).toBe('system')
    change(THEME_KEY, 'light')
    change(null, null)
    expect(currentThemeChoice()).toBe('system')
    expect(notify).toHaveBeenCalledTimes(4)
    unsubscribe()
  })

  it('follows the system while Match system is chosen', () => {
    const listeners: (() => void)[] = []
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: (_: string, fn: () => void) => listeners.push(fn), removeEventListener: vi.fn() }))
    const notify = vi.fn()
    const unsubscribe = subscribeTheme(notify)
    listeners.forEach((fn) => fn())
    expect(notify).toHaveBeenCalledTimes(1)
    unsubscribe()
  })
})

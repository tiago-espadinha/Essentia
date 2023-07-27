import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { useReminders } from '../hooks/useReminders'
import { STORAGE_KEY } from '../data/storage'
import { showNotification } from '../data/notify'
import { $, click, openNewHabit, renderApp, setupApp, submit, type } from './testing'

// Local times, so results do not depend on the time zone. 2022-09-22 is a Thursday.
const at = (hours: number, minutes = 0, date = 22) => new Date(2022, 8, date, hours, minutes)
const HOUR = 60 * 60 * 1000
const habit = (overrides: Partial<Habit> = {}): Habit =>
  ({ id: 'a', name: 'Read', category: 'General', createdAt: '2022-09-01T08:00:00.000Z', days: [], unit: '', target: null, log: {}, remindAt: '07:00', ...overrides })

/** A stand-in for the browser's Notification, recording what each page showed. */
function stubNotifications(permission: NotificationPermission = 'granted', { throws = false } = {}) {
  const shown: { title: string; options?: NotificationOptions }[] = []
  const requestPermission = vi.fn(async () => permission)
  vi.stubGlobal('Notification', class {
    static permission = permission
    static requestPermission = requestPermission
    onclick: (() => void) | null = null
    constructor(title: string, options?: NotificationOptions) {
      if (throws) throw new TypeError('Illegal constructor')
      shown.push({ title, options })
    }
    close() {}
  })
  return { shown, requestPermission }
}

function Reminders({ habits }: { habits: Habit[] }) {
  useReminders(habits)
  return null
}

describe('reminders while the page is open', () => {
  const roots: Root[] = []
  /** Opens a page (a tab) at the current fake time. */
  function open(habits: Habit[]) {
    const root = createRoot(document.createElement('div'))
    roots.push(root)
    act(() => root.render(<Reminders habits={habits} />))
    return {
      update: (next: Habit[]) => act(() => root.render(<Reminders habits={next} />)),
      close: () => act(() => root.unmount()),
    }
  }
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))

  beforeEach(() => {
    localStorage.clear()
    // Timers are faked too, so a scheduled reminder fires when time is advanced.
    vi.useFakeTimers()
    vi.setSystemTime(at(6))
  })
  afterEach(() => {
    for (const root of roots.splice(0)) act(() => root.unmount())
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('shows a due, not-done habit once at its time', () => {
    const { shown } = stubNotifications()
    open([habit()])
    advance(HOUR - 1000)
    expect(shown).toEqual([])
    advance(1000)
    expect(shown).toEqual([{ title: 'Read', options: { body: 'Still to do today.', tag: 'a-2022-09-22' } }])
    advance(3 * HOUR)
    expect(shown).toHaveLength(1)
  })

  it('shows it once across this device’s tabs and a reload', () => {
    const { shown } = stubNotifications()
    open([habit()])
    open([habit()])
    advance(HOUR)
    expect(shown).toHaveLength(1)
    // A page loaded in the same minute finds it already taken.
    open([habit()])
    advance(HOUR)
    expect(shown).toHaveLength(1)
  })

  it('does not catch up on a time passed before the page opened', () => {
    const { shown } = stubNotifications()
    vi.setSystemTime(at(9))
    open([habit()])
    advance(HOUR)
    expect(shown).toEqual([])
  })

  it('checks at the time, so a habit done or not due by then is skipped', () => {
    const { shown } = stubNotifications()
    const page = open([habit(), habit({ id: 'b', name: 'Run', days: [1] })])
    advance(HOUR / 2)
    page.update([habit({ log: { '2022-09-22': 1 } }), habit({ id: 'b', name: 'Run', days: [1] })])
    advance(HOUR)
    expect(shown).toEqual([])
  })

  it('follows an edited time, and stops when the page closes', () => {
    const { shown } = stubNotifications()
    const page = open([habit()])
    page.update([habit({ remindAt: '08:00' })])
    advance(HOUR)
    expect(shown).toEqual([])
    advance(HOUR)
    expect(shown).toHaveLength(1)
    page.close()
    advance(24 * HOUR)
    expect(shown).toHaveLength(1)
  })

  it('does not catch up on a time set or synced after it passed, and keeps it for the next day', () => {
    const { shown } = stubNotifications()
    const page = open([habit({ remindAt: undefined })])
    advance(2 * HOUR)
    page.update([habit({ remindAt: '07:30' })])
    advance(HOUR)
    expect(shown).toEqual([])
    advance(23 * HOUR)
    expect(shown.map((item) => item.options?.tag)).toEqual(['a-2022-09-23'])
  })

  it('shows through Virtus’s own worker only, never the hub’s', async () => {
    stubNotifications()
    vi.stubEnv('BASE_URL', '/virtus/')
    const own = { scope: new URL('/virtus/', location.href).href, active: {}, showNotification: vi.fn(async () => {}) }
    const hub = { ...own, scope: new URL('/', location.href).href, showNotification: vi.fn(async () => {}) }
    const getRegistration = vi.fn(async () => own)
    vi.stubGlobal('navigator', { ...navigator, serviceWorker: { getRegistration } })
    await showNotification('Read', { tag: 'x' })
    expect(own.showNotification).toHaveBeenCalledWith('Read', { tag: 'x' })
    getRegistration.mockResolvedValue(hub)
    await showNotification('Read', { tag: 'y' })
    expect(hub.showNotification).not.toHaveBeenCalled()
  })

  it('shows it again the next due day', () => {
    const { shown } = stubNotifications()
    open([habit()])
    advance(25 * HOUR)
    expect(shown.map((item) => item.options?.tag)).toEqual(['a-2022-09-22', 'a-2022-09-23'])
  })

  it('shows nothing without permission or the Notification API, and survives a browser that refuses', () => {
    const denied = stubNotifications('denied')
    open([habit()])
    advance(HOUR)
    expect(denied.shown).toEqual([])

    vi.unstubAllGlobals()
    localStorage.clear()
    vi.setSystemTime(at(6))
    expect('Notification' in globalThis).toBe(false)
    expect(() => {
      open([habit()])
      advance(HOUR)
    }).not.toThrow()

    localStorage.clear()
    vi.setSystemTime(at(6))
    stubNotifications('granted', { throws: true })
    const report = vi.spyOn(console, 'error').mockImplementation(() => {})
    open([habit()])
    advance(HOUR)
    // The rejection is reported on the next microtask.
    return Promise.resolve().then(() => expect(report).toHaveBeenCalledWith('A reminder could not be shown.', expect.any(TypeError)))
  })
})

describe('Remind me in the habit form', () => {
  setupApp()

  const saved = (): Habit[] => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
  const time = () => $<HTMLInputElement>('#add-remind')

  function addWithTime(value: string) {
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Read')
    type(time(), value)
    submit($<HTMLFormElement>('dialog form'))
  }

  it('says it works only while Virtus is open, and saves the time', () => {
    stubNotifications('granted')
    renderApp()
    openNewHabit()
    expect($('#add-remind-hint').textContent).toBe('Works only while Virtus is open in a tab.')
    type($<HTMLInputElement>('#add-habit'), 'Read')
    type(time(), '07:30')
    submit($<HTMLFormElement>('dialog form'))
    expect(saved()[0].remindAt).toBe('07:30')
  })

  it('asks for permission on the first save with a time, and only then', () => {
    const { requestPermission } = stubNotifications('default')
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Run')
    submit($<HTMLFormElement>('dialog form'))
    expect(requestPermission).not.toHaveBeenCalled()
    addWithTime('07:30')
    expect(requestPermission).toHaveBeenCalledTimes(1)
  })

  it('explains blocked notifications, and still saves the time', () => {
    const { requestPermission } = stubNotifications('denied')
    renderApp()
    openNewHabit()
    type(time(), '07:30')
    expect($('#add-remind-access').textContent).toContain('Notifications are blocked for Virtus')
    expect(time().getAttribute('aria-describedby')).toContain('add-remind-access')
    type($<HTMLInputElement>('#add-habit'), 'Read')
    submit($<HTMLFormElement>('dialog form'))
    expect(requestPermission).not.toHaveBeenCalled()
    expect(saved()[0].remindAt).toBe('07:30')
  })

  it('says when the browser cannot show notifications, and still saves the time', () => {
    renderApp()
    addWithTime('07:30')
    expect(saved()[0].remindAt).toBe('07:30')
    openNewHabit()
    type(time(), '08:00')
    expect($('#add-remind-access').textContent).toContain('can’t show notifications')
  })

  it('refuses a partly typed time, and Clear time removes it', () => {
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Read')
    const input = time()
    Object.defineProperty(input, 'validity', { configurable: true, value: { badInput: true } })
    act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    submit($<HTMLFormElement>('dialog form'))
    expect($('#add-remind-error').textContent).toBe('Enter a full time, or clear it.')
    expect(saved()).toEqual([])
    Object.defineProperty(input, 'validity', { configurable: true, value: { badInput: false } })
    click([...document.querySelectorAll('button')].find((button) => button.textContent === 'Clear time')!)
    submit($<HTMLFormElement>('dialog form'))
    expect(saved()[0]).not.toHaveProperty('remindAt')
  })

  it('refuses a partly typed time submitted with Enter, before any change or blur', () => {
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Read')
    Object.defineProperty(time(), 'validity', { configurable: true, value: { badInput: true } })
    submit($<HTMLFormElement>('dialog form'))
    expect($('#add-remind-error').textContent).toBe('Enter a full time, or clear it.')
    expect(saved()).toEqual([])
    expect([...document.querySelectorAll('button')].some((button) => button.textContent === 'Clear time')).toBe(true)
  })
})

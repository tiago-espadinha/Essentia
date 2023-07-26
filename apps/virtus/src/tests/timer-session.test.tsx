import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { amountOf, elapsedOf, formatClock, minutesOf, pauseTimer, readSession, resumeTimer, startTimer } from '../domain/timer'
import { loadTimer, TIMER_KEY } from '../data/storage'
import { useTimer } from '../hooks/useTimer'

const MINUTE = 60_000
const T = Date.parse('2022-09-22T12:00:00Z')

const habit = (overrides: Partial<Habit> = {}): Habit =>
  ({ id: 'meditate', name: 'Meditate', category: 'Mind', createdAt: '2022-09-01T08:00:00.000Z', days: [], unit: 'min', target: 20, log: {}, showTimer: true, ...overrides })

describe('a timer session', () => {
  it('counts from the start, holds while paused and goes on after a resume', () => {
    const started = startTimer('meditate', T)
    expect(elapsedOf(started, T + 5 * MINUTE)).toBe(5 * MINUTE)
    const paused = pauseTimer(started, T + 5 * MINUTE)
    expect(elapsedOf(paused, T + 60 * MINUTE)).toBe(5 * MINUTE)
    expect(elapsedOf(resumeTimer(paused, T + 60 * MINUTE), T + 63 * MINUTE)).toBe(8 * MINUTE)
  })

  it('counts nothing for a clock set back while it runs', () => {
    expect(elapsedOf(startTimer('meditate', T), T - MINUTE)).toBe(0)
  })

  it('logs whole minutes to the nearest, and hours to 2 decimals', () => {
    const started = startTimer('meditate', T)
    expect(minutesOf(started, T + 29_999)).toBe(0)
    expect(minutesOf(started, T + 90_000)).toBe(2)
    expect(amountOf(25, 'min')).toBe(25)
    expect(amountOf(25, 'h')).toBe(0.42)
  })

  it('shows minutes and seconds, and hours from an hour', () => {
    expect(formatClock(65_000)).toBe('01:05')
    expect(formatClock(3_723_000)).toBe('1:02:03')
  })

  it('trusts only a well-formed stored session', () => {
    expect(readSession({ habitId: 'a', banked: 0, since: T })).toEqual({ habitId: 'a', banked: 0, since: T })
    expect(readSession({ habitId: 'a', banked: 1000, since: null })).toEqual({ habitId: 'a', banked: 1000, since: null })
    for (const saved of [null, 'x', { habitId: 1, banked: 0, since: T }, { habitId: 'a', banked: -1, since: T }, { habitId: 'a', banked: 0, since: 'now' }]) {
      expect(readSession(saved)).toBeNull()
    }
  })
})

describe('useTimer', () => {
  let root: Root
  let timer: ReturnType<typeof useTimer>

  function Probe({ habits }: { habits: Habit[] }) {
    timer = useTimer(habits)
    return null
  }
  const mount = (habits: Habit[]) => act(() => root.render(<Probe habits={habits} />))

  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(T)
    root = createRoot(document.createElement('div'))
  })
  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
  })

  it('keeps the elapsed time through a reload', () => {
    mount([habit()])
    act(() => timer.start('meditate'))
    act(() => vi.advanceTimersByTime(3 * MINUTE))
    expect(elapsedOf(timer.session!, Date.now())).toBe(3 * MINUTE)

    // A reload: the page goes, time passes, and a new page reads the stored session.
    act(() => root.unmount())
    vi.setSystemTime(T + 10 * MINUTE)
    root = createRoot(document.createElement('div'))
    mount([habit()])
    expect(timer.habit?.id).toBe('meditate')
    expect(elapsedOf(timer.session!, Date.now())).toBe(10 * MINUTE)
  })

  it('keeps a paused session paused across a reload, and ends it on discard', () => {
    mount([habit()])
    act(() => timer.start('meditate'))
    act(() => vi.advanceTimersByTime(2 * MINUTE))
    act(() => timer.pause())
    act(() => root.unmount())
    vi.setSystemTime(T + 60 * MINUTE)
    root = createRoot(document.createElement('div'))
    mount([habit()])
    expect(minutesOf(timer.session!, Date.now())).toBe(2)

    act(() => timer.end())
    expect(timer.session).toBeNull()
    expect(localStorage.getItem(TIMER_KEY)).toBeNull()
  })

  it('follows a session stopped in another tab', () => {
    mount([habit()])
    act(() => timer.start('meditate'))
    localStorage.removeItem(TIMER_KEY)
    act(() => { dispatchEvent(new StorageEvent('storage', { key: TIMER_KEY })) })
    expect(timer.session).toBeNull()
  })

  it('ends a session whose habit is gone or no longer shows a timer', () => {
    mount([habit()])
    act(() => timer.start('meditate'))
    mount([habit({ showTimer: undefined })])
    expect(timer.session).toBeNull()
    expect(loadTimer()).toBeNull()
  })
})

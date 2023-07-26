import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { loadHabits, loadStamps, saveHabits, saveStamps, STORAGE_KEY, SYNC_KEY } from '../data/storage'
import { NO_STAMPS } from '../data/sync'

const valid: Habit = {
  id: 'a',
  name: 'Read',
  category: 'Learning',
  createdAt: '2022-08-15T08:00:00.000Z',
  days: [1, 3],
  unit: 'pages',
  target: 20,
  log: { '2022-08-15': 12 },
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

const store = (value: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value))

describe('habit storage', () => {
  it('starts empty when nothing is saved, with no demo habits', () => {
    expect(loadHabits()).toEqual([])
  })

  it('round-trips the list under the prefixed key', () => {
    expect(saveHabits([valid])).toBe(true)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([valid])
    expect(loadHabits()).toEqual([valid])
  })

  it('does not read the old unprefixed key', () => {
    localStorage.setItem('habit-tracker-data', JSON.stringify([valid]))
    expect(loadHabits()).toEqual([])
  })

  it('reads a habit saved before tags as having none, and keeps saved tags', () => {
    store([valid, { ...valid, id: 'b', tags: ['morning', 'focus'] }])
    const [before, tagged] = loadHabits()
    expect(before).toEqual(valid)
    expect(before).not.toHaveProperty('tags')
    expect(tagged.tags).toEqual(['morning', 'focus'])
  })

  it('drops saved tags that break the rules, keeping the habit', () => {
    store([{ ...valid, tags: ['Morning', 'morning', 'a b', 'x'.repeat(31), 7] }, { ...valid, id: 'b', tags: 'morning' }])
    const [cleaned, notAList] = loadHabits()
    expect(cleaned.tags).toEqual(['morning'])
    expect(notAList).not.toHaveProperty('tags')
  })

  it('ignores corrupt or non-list data', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(loadHabits()).toEqual([])
    store({ id: 'a' })
    expect(loadHabits()).toEqual([])
  })

  it('skips malformed and repeated habits and keeps the valid ones', () => {
    store([
      valid,
      null,
      { ...valid, id: 2 },
      { ...valid, id: 'b', name: ' ' },
      { ...valid, id: 'c', days: [7] },
      { ...valid, id: 'd', target: -1 },
      { ...valid, id: 'e', createdAt: 'yesterday' },
      { ...valid, id: 'f', log: [] },
      { ...valid, name: 'Repeat' },
    ])
    expect(loadHabits()).toEqual([valid])
  })

  it('drops bad log entries and falls back to the default category', () => {
    store([{ ...valid, category: ' ', log: { '2022-08-15': 3, '2022-02-30': 1, 'today': 1, '2022-08-14': 0, '2022-08-13': '2' } }])
    expect(loadHabits()).toEqual([{ ...valid, category: 'General', log: { '2022-08-15': 3 } }])
  })

  it('drops log days before 2000 or after today', () => {
    const log = { '1999-12-31': 1, '0100-01-01': 1, '2099-01-01': 1, '2022-08-15': 1 }
    store([{ ...valid, log }])
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2022, 7, 15, 9))
    try {
      expect(loadHabits()[0].log).toEqual({ '2022-08-15': 1 })
    } finally {
      vi.useRealTimers()
    }
  })

  it('loads a habit saved before schedules unchanged, with no schedule key', () => {
    store([valid])
    expect(loadHabits()[0]).not.toHaveProperty('schedule')
  })

  it('round-trips each schedule kind', () => {
    const habits: Habit[] = [
      { ...valid, id: 'w', days: [], schedule: { kind: 'times_week', times: 3 } },
      { ...valid, id: 'e', days: [], schedule: { kind: 'every', every: 2, from: '2022-08-01' } },
      { ...valid, id: 'a', days: [], schedule: { kind: 'amount_week' } },
      { ...valid, id: 'm', days: [], schedule: { kind: 'times_month', times: 8 } },
      { ...valid, id: 'd', days: [], schedule: { kind: 'month_day', day: 31 } },
    ]
    saveHabits(habits)
    expect(loadHabits()).toEqual(habits)
  })

  it('keeps only a schedule’s own fields and no weekdays beside it', () => {
    store([{ ...valid, schedule: { kind: 'times_week', times: 3, day: 9, every: 'x' } }])
    expect(loadHabits()).toEqual([{ ...valid, days: [], schedule: { kind: 'times_week', times: 3 } }])
  })

  it('reads a schedule it cannot keep as every day, keeping the habit and its log', () => {
    const fallback = { ...valid, days: [] as Habit['days'] }
    for (const schedule of [
      { kind: 'yearly' },
      { kind: 'times_week', times: 9 },
      { kind: 'every', every: 3, from: 'soon' },
      { kind: 'month_day', day: '5' },
    ]) {
      store([{ ...valid, days: [], schedule }])
      expect(loadHabits()).toEqual([fallback])
    }
    store([{ ...valid, days: [], unit: '', target: null, schedule: { kind: 'amount_week' } }])
    expect(loadHabits()).toEqual([{ ...fallback, unit: '', target: null }])
    store([{ ...valid, schedule: { kind: 'days' } }])
    expect(loadHabits()).toEqual([valid])
  })

  it('reads a schedule that is not an object as every day, keeping the habit', () => {
    store([{ ...valid, schedule: 'weekly' }, { ...valid, id: 'b', schedule: null }])
    expect(loadHabits().map((habit) => [habit.id, habit.schedule])).toEqual([
      [valid.id, undefined],
      ['b', undefined],
    ])
  })

  it('reports a refused save', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    expect(saveHabits([valid])).toBe(false)
  })
})

describe('sync stamp storage', () => {
  const stamps = {
    owner: 'user-1',
    habits: { a: '2022-09-20T08:00:00.000Z' },
    deleted: { b: '2022-09-21T08:00:00.000Z' },
    days: { a: { '2022-09-20': '2022-09-20T09:00:00.000Z' } },
  }

  it('round-trips the stamps under their own key', () => {
    expect(saveStamps(stamps)).toBe(true)
    expect(JSON.parse(localStorage.getItem(SYNC_KEY)!)).toEqual(stamps)
    expect(loadStamps()).toEqual(stamps)
  })

  it('starts over from missing, corrupt or malformed stamps', () => {
    expect(loadStamps()).toEqual(NO_STAMPS)
    localStorage.setItem(SYNC_KEY, '{')
    expect(loadStamps()).toEqual(NO_STAMPS)
    for (const bad of [[], { ...stamps, owner: 1 }, { ...stamps, habits: { a: 'soon' } }, { ...stamps, days: { a: { x: 3 } } }]) {
      localStorage.setItem(SYNC_KEY, JSON.stringify(bad))
      expect(loadStamps()).toEqual(NO_STAMPS)
    }
  })
})

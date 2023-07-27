import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDraft, createHabit, showsTimer, timerUnitOf, type Habit, type HabitDraft } from '../domain/habits'
import { EMPTY_FORM, formOf, readForm } from '../domain/habitForm'
import { loadHabits, saveHabits, STORAGE_KEY } from '../data/storage'
import { merge, NO_STAMPS, readRemote, stampChanges, type HabitRow, type Remote } from '../data/sync'

const ID = '0b5c1f6e-4b7a-4c1d-9e2f-1a2b3c4d5e6f'
const T0 = '2022-09-19T08:00:00.000Z'
const T1 = '2022-09-20T08:00:00.000Z'
const NOW = '2022-09-22T08:00:00.000Z'

const habit = (overrides: Partial<Habit> = {}): Habit =>
  ({ id: ID, name: 'Meditate', category: 'General', createdAt: T0, days: [], unit: 'min', target: 20, log: {}, ...overrides })
const draft = (overrides: Partial<HabitDraft> = {}): HabitDraft => ({ name: 'Meditate', category: '', days: [], unit: 'min', target: 20, ...overrides })
const row = (overrides: Partial<HabitRow> = {}): HabitRow => ({
  id: ID, name: 'Meditate', category: 'General', days: [], unit: 'min', target: 20, schedule: 'days', times: null, every_days: null,
  start_day: null, month_day: null, tags: [], ask_note: false, show_timer: false, remind_at: null, created_at: T0, updated_at: T0, deleted_at: null, ...overrides,
})
const remote = (habits: HabitRow[]): Remote => ({ habits, checkIns: [] })

describe('Show a timer', () => {
  it('reads minutes and hours in English and Portuguese, case and spaces ignored, and nothing else', () => {
    for (const unit of ['min', 'Mins', ' minute ', 'MINUTES', 'minuto', 'minutos']) expect(timerUnitOf(unit)).toBe('min')
    for (const unit of ['h', 'hr', 'Hrs', 'hour', 'hours', 'hora', 'Horas']) expect(timerUnitOf(unit)).toBe('h')
    for (const unit of ['', 'pages', 'km', 'seconds', 'minutes a day']) expect(timerUnitOf(unit)).toBeNull()
  })

  it('turns on and off from the form, and only for an amount in minutes or hours', () => {
    expect(EMPTY_FORM.showTimer).toBe(false)
    const form = { ...EMPTY_FORM, name: 'Meditate', numeric: true, unit: 'min', target: '20' }
    expect(readForm({ ...form, showTimer: true })).toMatchObject({ draft: { showTimer: true } })
    expect(readForm(form)).not.toHaveProperty('draft.showTimer')
    expect(readForm({ ...form, unit: 'pages', showTimer: true })).not.toHaveProperty('draft.showTimer')
    expect(readForm({ ...form, numeric: false, showTimer: true })).not.toHaveProperty('draft.showTimer')
    expect(formOf(habit({ showTimer: true })).showTimer).toBe(true)
    expect(formOf(habit()).showTimer).toBe(false)
  })

  it('is dropped when an edit moves the unit away from minutes or hours', () => {
    const timed = createHabit(draft({ showTimer: true }), new Date(T0), ID)!
    expect(showsTimer(timed)).toBe(true)
    expect(applyDraft(timed, draft({ unit: 'hours', showTimer: true }))).toMatchObject({ showTimer: true })
    expect(applyDraft(timed, draft({ unit: 'pages', showTimer: true }))).not.toHaveProperty('showTimer')
    expect(applyDraft(timed, draft())).not.toHaveProperty('showTimer')
  })
})

describe('the timer setting on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2022-09-22T12:00:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('round-trips the setting; a habit saved before the timer has none', () => {
    const timed = habit({ id: 'a', showTimer: true })
    saveHabits([timed, habit({ id: 'b' })])
    expect(loadHabits()).toEqual([timed, habit({ id: 'b' })])
  })

  it('drops a stored setting that is not true, or on a unit a timer cannot log in', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([habit({ id: 'a', showTimer: 'yes' as never }), habit({ id: 'b', unit: 'pages', showTimer: true })]))
    expect(loadHabits().map((loaded) => 'showTimer' in loaded)).toEqual([false, false])
  })
})

describe('the timer setting in sync', () => {
  it('syncs Show a timer as a habit setting', () => {
    const timed = habit({ showTimer: true })
    const stamps = stampChanges([habit()], [timed], NO_STAMPS, T1)
    expect(stamps.habits).toEqual({ [ID]: T1 })
    expect(merge([timed], stamps, remote([row()]), NOW).push.habits[0].show_timer).toBe(true)
    expect(merge([habit()], NO_STAMPS, remote([row({ show_timer: true })]), NOW).habits[0].showTimer).toBe(true)
  })

  it('reads the account’s setting as off on a unit a timer cannot log in, and skips a row whose setting is not a boolean', () => {
    expect(merge([], NO_STAMPS, remote([row({ unit: 'pages', show_timer: true })]), NOW).habits[0]).not.toHaveProperty('showTimer')
    expect(readRemote([{ ...row(), show_timer: 'yes' }], [], '2000-01-01', '2022-09-22').habits).toEqual([])
  })
})

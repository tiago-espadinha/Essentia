import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDraft, createHabit, isReminderTime, type Habit, type HabitDraft } from '../domain/habits'
import { EMPTY_FORM, formOf, readForm } from '../domain/habitForm'
import { loadHabits, saveHabits, STORAGE_KEY } from '../data/storage'
import { merge, NO_STAMPS, readRemote, stampChanges, type HabitRow, type Remote } from '../data/sync'

const ID = '0b5c1f6e-4b7a-4c1d-9e2f-1a2b3c4d5e6f'
const T0 = '2022-09-19T08:00:00.000Z'
const T1 = '2022-09-20T08:00:00.000Z'
const NOW = '2022-09-22T08:00:00.000Z'

const habit = (overrides: Partial<Habit> = {}): Habit =>
  ({ id: ID, name: 'Read', category: 'General', createdAt: T0, days: [], unit: '', target: null, log: {}, ...overrides })
const draft = (overrides: Partial<HabitDraft> = {}): HabitDraft => ({ name: 'Read', category: '', days: [], unit: '', target: null, ...overrides })
const row = (overrides: Partial<HabitRow> = {}): HabitRow => ({
  id: ID, name: 'Read', category: 'General', days: [], unit: '', target: null, schedule: 'days', times: null, every_days: null,
  start_day: null, month_day: null, tags: [], ask_note: false, show_timer: false, remind_at: null, created_at: T0, updated_at: T0, deleted_at: null, ...overrides,
})
const remote = (habits: HabitRow[]): Remote => ({ habits, checkIns: [] })

describe('Remind me in the form', () => {
  const form = { ...EMPTY_FORM, name: 'Read' }

  it('reads only a full 24-hour time', () => {
    for (const time of ['00:00', '07:05', '23:59']) expect(isReminderTime(time)).toBe(true)
    for (const time of ['24:00', '07:60', '7:05', ' 07:00', '07:00:00', '', 'abc', 7, null]) expect(isReminderTime(time)).toBe(false)
  })

  it('saves the time, or none when the field is empty', () => {
    expect(EMPTY_FORM.remindAt).toBe('')
    expect(readForm({ ...form, remindAt: '07:30' })).toMatchObject({ draft: { remindAt: '07:30' } })
    expect(readForm(form)).not.toHaveProperty('draft.remindAt')
    expect(formOf(habit({ remindAt: '07:30' })).remindAt).toBe('07:30')
    expect(formOf(habit()).remindAt).toBe('')
  })

  it('refuses a partly typed time', () => {
    expect(readForm({ ...form, remindPartial: true })).toEqual({ errors: { remind: 'Enter a full time, or clear it.' } })
    expect(readForm({ ...form, remindAt: '25:00' })).toEqual({ errors: { remind: 'Enter a full time, or clear it.' } })
  })

  it('keeps the time through an edit and drops it when cleared', () => {
    const reminded = createHabit(draft({ remindAt: '07:30' }), new Date(T0), ID)!
    expect(reminded.remindAt).toBe('07:30')
    expect(applyDraft(reminded, draft({ remindAt: '08:00' }))).toMatchObject({ remindAt: '08:00' })
    expect(applyDraft(reminded, draft())).not.toHaveProperty('remindAt')
  })
})

describe('the reminder time on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2022-09-22T12:00:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('round-trips the time; a habit saved before reminders has none', () => {
    const reminded = habit({ id: 'a', remindAt: '07:30' })
    saveHabits([reminded, habit({ id: 'b' })])
    expect(loadHabits()).toEqual([reminded, habit({ id: 'b' })])
  })

  it('drops a stored time that is not HH:MM', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([habit({ id: 'a', remindAt: '25:00' }), habit({ id: 'b', remindAt: 7 as never })]))
    expect(loadHabits().map((loaded) => 'remindAt' in loaded)).toEqual([false, false])
  })
})

describe('the reminder time in sync', () => {
  it('syncs Remind me as a habit setting', () => {
    const reminded = habit({ remindAt: '07:30' })
    const stamps = stampChanges([habit()], [reminded], NO_STAMPS, T1)
    expect(stamps.habits).toEqual({ [ID]: T1 })
    expect(merge([reminded], stamps, remote([row()]), NOW).push.habits[0].remind_at).toBe('07:30')
    const cleared = stampChanges([reminded], [habit()], NO_STAMPS, T1)
    expect(merge([habit()], cleared, remote([row({ remind_at: '07:30' })]), NOW).push.habits[0].remind_at).toBeNull()
  })

  it('reads the account’s time, and none from null', () => {
    expect(merge([], NO_STAMPS, remote([row({ remind_at: '07:30' })]), NOW).habits[0].remindAt).toBe('07:30')
    expect(merge([], NO_STAMPS, remote([row()]), NOW).habits[0]).not.toHaveProperty('remindAt')
  })

  it('skips a row whose time is not null or HH:MM', () => {
    for (const remind_at of ['7pm', '24:00', 5, undefined]) {
      expect(readRemote([{ ...row(), remind_at }], [], '2000-01-01', '2022-09-22').habits).toEqual([])
    }
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDraft, createHabit, fitsNote, logValue, NOTE_LIMIT, noteOf, setNote, toggleDay, type Habit, type HabitDraft } from '../domain/habits'
import { loadHabits, saveHabits, STORAGE_KEY } from '../data/storage'
import { LIMITS, merge, NO_STAMPS, readRemote, stampChanges, type CheckInRow, type HabitRow, type Remote } from '../data/sync'

const ID = '0b5c1f6e-4b7a-4c1d-9e2f-1a2b3c4d5e6f'
const T0 = '2022-09-19T08:00:00.000Z'
const T1 = '2022-09-20T08:00:00.000Z'
const T2 = '2022-09-21T08:00:00.000Z'
const NOW = '2022-09-22T08:00:00.000Z'
const DAY = '2022-09-20'

const habit = (overrides: Partial<Habit> = {}): Habit =>
  ({ id: ID, name: 'Read', category: 'General', createdAt: T0, days: [], unit: '', target: null, log: {}, ...overrides })
const draft = (overrides: Partial<HabitDraft> = {}): HabitDraft => ({ name: 'Read', category: '', days: [], unit: '', target: null, ...overrides })
const row = (overrides: Partial<HabitRow> = {}): HabitRow => ({
  id: ID, name: 'Read', category: 'General', days: [], unit: '', target: null, schedule: 'days', times: null, every_days: null,
  start_day: null, month_day: null, tags: [], ask_note: false, show_timer: false, remind_at: null, created_at: T0, updated_at: T0, deleted_at: null, ...overrides,
})
const checkIn = (value: number, note: string | null, at: string, day = DAY): CheckInRow => ({ habit_id: ID, day, value, note, updated_at: at })
const remote = (habits: HabitRow[], checkIns: CheckInRow[] = []): Remote => ({ habits, checkIns })

describe('note rules', () => {
  it('saves, edits and clears a day’s note, folding it onto one trimmed line', () => {
    const noted = setNote(habit(), DAY, '  Finished\n chapter   9 ')
    expect(noteOf(noted, DAY)).toBe('Finished chapter 9')
    expect(noteOf(setNote(noted, DAY, 'Chapter 10'), DAY)).toBe('Chapter 10')
    expect(setNote(noted, DAY, '   ')).not.toHaveProperty('notes')
  })

  it('folds control characters, which the table refuses, like spaces', () => {
    expect(noteOf(setNote(habit(), DAY, 'a\u0007b\u0085c\u0000d\u001f\u007f'), DAY)).toBe('a b c d')
  })

  it('takes 280 characters, counting an emoji as one, and refuses a longer note without changing the stored one', () => {
    expect(NOTE_LIMIT).toBe(280)
    expect(LIMITS.note).toBe(NOTE_LIMIT)
    expect(fitsNote('🙂'.repeat(280))).toBe(true)
    expect(fitsNote('a'.repeat(281))).toBe(false)
    const noted = setNote(habit(), DAY, 'Kept')
    expect(setNote(noted, DAY, 'a'.repeat(281))).toBe(noted)
  })

  it('keeps a note when the day’s check-in is cleared', () => {
    const noted = setNote(toggleDay(habit(), DAY), DAY, 'Train both ways')
    expect(noteOf(toggleDay(noted, DAY), DAY)).toBe('Train both ways')
    expect(noteOf(logValue(noted, DAY, 0), DAY)).toBe('Train both ways')
  })

  it('turns Ask for a note on and off from the form, keeping notes through an edit', () => {
    const asking = createHabit(draft({ askNote: true }), new Date(T0), ID)!
    expect(asking.askNote).toBe(true)
    expect(createHabit(draft(), new Date(T0), ID)).not.toHaveProperty('askNote')
    const edited = applyDraft(setNote(asking, DAY, 'Kept'), draft())!
    expect(edited).not.toHaveProperty('askNote')
    expect(noteOf(edited, DAY)).toBe('Kept')
  })
})

describe('notes on this device', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2022-09-22T12:00:00'))
  })
  afterEach(() => vi.useRealTimers())

  it('round-trips notes and the setting; a habit saved before notes has none and does not ask', () => {
    const noted = { ...setNote(habit({ id: 'a' }), DAY, 'Finished chapter 9'), askNote: true as const }
    saveHabits([noted, habit({ id: 'b' })])
    expect(loadHabits()).toEqual([noted, habit({ id: 'b' })])
  })

  it('drops stored notes that break the rules, sit on a bad day, or are not text', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([habit({
      askNote: 'yes' as never,
      notes: { [DAY]: ' Kept ', '2022-09-21': 'a'.repeat(281), '2099-01-01': 'Future', '1999-12-31': 'Too old', '2022-09-19': 7 } as never,
    })]))
    const [loaded] = loadHabits()
    expect(loaded.notes).toEqual({ [DAY]: 'Kept' })
    expect(loaded).not.toHaveProperty('askNote')
  })
})

describe('notes in sync', () => {
  it('stamps the day when only its note changes, and uploads the note with the day’s value', () => {
    const before = habit({ log: { [DAY]: 1 } })
    const after = setNote(before, DAY, 'Finished chapter 9')
    const stamps = stampChanges([before], [after], NO_STAMPS, T1)
    expect(stamps.days[ID]).toEqual({ [DAY]: T1 })
    expect(stamps.habits).toEqual({})

    const { push } = merge([after], stamps, remote([row({ updated_at: T2 })]), NOW)
    expect(push.checkIns).toEqual([checkIn(1, 'Finished chapter 9', T1)])
  })

  it('uploads a note on a day without a check-in as value 0, and a cleared note as null', () => {
    const noted = setNote(habit(), DAY, 'Rest day')
    const added = merge([noted], stampChanges([habit()], [noted], NO_STAMPS, T1), remote([row({ updated_at: T2 })]), NOW)
    expect(added.push.checkIns).toEqual([checkIn(0, 'Rest day', T1)])

    const cleared = setNote(noted, DAY, '')
    const stamps = stampChanges([noted], [cleared], added.stamps, T2)
    const { push } = merge([cleared], stamps, remote([row({ updated_at: T2 })], [checkIn(0, 'Rest day', T1)]), NOW)
    expect(push.checkIns).toEqual([checkIn(0, null, T2)])
  })

  it('takes a newer note from the account, and the account’s cleared note', () => {
    const local = setNote(habit({ log: { [DAY]: 1 } }), DAY, 'Old')
    const stamps = { ...NO_STAMPS, habits: { [ID]: T0 }, days: { [ID]: { [DAY]: T0 } } }
    const newer = merge([local], stamps, remote([row()], [checkIn(1, 'From the phone', T1)]), NOW)
    expect(noteOf(newer.habits[0], DAY)).toBe('From the phone')
    expect(newer.push.checkIns).toEqual([])

    const gone = merge([local], stamps, remote([row()], [checkIn(1, null, T1)]), NOW)
    expect(gone.habits[0]).not.toHaveProperty('notes')
  })

  it('syncs Ask for a note as a habit setting', () => {
    const asking = { ...habit(), askNote: true as const }
    const stamps = stampChanges([habit()], [asking], NO_STAMPS, T1)
    expect(stamps.habits).toEqual({ [ID]: T1 })
    expect(merge([asking], stamps, remote([row()]), NOW).push.habits[0].ask_note).toBe(true)
    expect(merge([habit()], NO_STAMPS, remote([row({ ask_note: true })]), NOW).habits[0].askNote).toBe(true)
  })

  it('reads an account note that breaks the rules as none, keeping the check-in', () => {
    const rows = [checkIn(1, 'a'.repeat(281), T1), checkIn(1, 42 as never, T1, '2022-09-19'), checkIn(1, ' Fine\n', T1, '2022-09-21')]
    const read = readRemote([row()], rows, '2000-01-01', '2022-09-22')
    expect(read.checkIns.map(({ day, value, note }) => [day, value, note])).toEqual([
      [DAY, 1, null],
      ['2022-09-19', 1, null],
      ['2022-09-21', 1, 'Fine'],
    ])
    expect(readRemote([{ ...row(), ask_note: 'yes' }], [], '2000-01-01', '2022-09-22').habits).toEqual([])
  })
})

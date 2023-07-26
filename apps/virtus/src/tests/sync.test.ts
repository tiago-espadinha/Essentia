import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { LIMITS, merge, NO_STAMPS, readRemote, stampChanges, type CheckInRow, type HabitRow, type Push, type Remote, type Stamps } from '../data/sync'

const ID = '0b5c1f6e-4b7a-4c1d-9e2f-1a2b3c4d5e6f'
const OTHER = '7d9e8f00-1111-4222-8333-444455556666'
const T0 = '2022-09-19T08:00:00.000Z'
const T1 = '2022-09-20T08:00:00.000Z'
const T2 = '2022-09-21T08:00:00.000Z'
const NOW = '2022-09-22T08:00:00.000Z'

function habit(overrides: Partial<Habit> = {}): Habit {
  return { id: ID, name: 'Read', category: 'General', createdAt: T0, days: [], unit: '', target: null, log: {}, ...overrides }
}

function row(overrides: Partial<HabitRow> = {}): HabitRow {
  return {
    id: ID,
    name: 'Read',
    category: 'General',
    days: [],
    unit: '',
    target: null,
    schedule: 'days',
    times: null,
    every_days: null,
    start_day: null,
    month_day: null,
    tags: [],
    ask_note: false, show_timer: false, remind_at: null,
    created_at: '2022-09-19T08:00:00+00:00',
    updated_at: T0,
    deleted_at: null,
    ...overrides,
  }
}

const checkIn = (day: string, value: number, at: string, habitId = ID, note: string | null = null): CheckInRow => ({
  habit_id: habitId,
  day,
  value,
  note,
  updated_at: at,
})

const remote = (habits: HabitRow[] = [], checkIns: CheckInRow[] = []): Remote => ({ habits, checkIns })
const stamps = (overrides: Partial<Stamps>): Stamps => ({ ...NO_STAMPS, ...overrides })

/** What the server holds after applying a push, to check the next sync has nothing left to send. */
function applied(server: Remote, push: Push): Remote {
  const habits = new Map(server.habits.map((r) => [r.id, r]))
  for (const r of push.habits) habits.set(r.id, r)
  for (const { id, at } of push.deletions) habits.set(id, { ...habits.get(id)!, updated_at: at, deleted_at: at })
  const checkIns = new Map(server.checkIns.map((r) => [`${r.habit_id}/${r.day}`, r]))
  for (const r of push.checkIns) checkIns.set(`${r.habit_id}/${r.day}`, r)
  return remote([...habits.values()], [...checkIns.values()])
}

describe('stampChanges', () => {
  it('stamps an added habit, a settings edit and only the day that was checked in', () => {
    const added = stampChanges([], [habit()], NO_STAMPS, T1)
    expect(added.habits).toEqual({ [ID]: T1 })

    const checked = stampChanges([habit()], [habit({ log: { '2022-09-20': 1 } })], added, T2)
    expect(checked.habits).toEqual({ [ID]: T1 })
    expect(checked.days).toEqual({ [ID]: { '2022-09-20': T2 } })

    const renamed = stampChanges([habit()], [habit({ name: 'Read more' })], checked, NOW)
    expect(renamed.habits).toEqual({ [ID]: NOW })
  })

  it('stamps a deletion, and an undo clears it while keeping the day stamps', () => {
    const before = stamps({ habits: { [ID]: T0 }, days: { [ID]: { '2022-09-20': T1 } } })
    const deleted = stampChanges([habit()], [], before, T2)
    expect(deleted.deleted).toEqual({ [ID]: T2 })
    expect(deleted.habits).toEqual({})

    const restored = stampChanges([], [habit()], deleted, NOW)
    expect(restored.deleted).toEqual({})
    expect(restored.habits).toEqual({ [ID]: NOW })
    expect(restored.days).toEqual({ [ID]: { '2022-09-20': T1 } })
  })
})

describe('merge', () => {
  it('uploads this device’s habits and check-ins on the first sign-in', () => {
    const local = [habit({ log: { '2022-09-20': 1 } })]
    const result = merge(local, NO_STAMPS, remote(), NOW)

    expect(result.habits).toEqual(local)
    expect(result.push.habits).toEqual([expect.objectContaining({ id: ID, name: 'Read', updated_at: T0, deleted_at: null })])
    expect(result.push.checkIns).toEqual([checkIn('2022-09-20', 1, NOW)])
    expect(merge(result.habits, result.stamps, applied(remote(), result.push), NOW).push).toEqual({ habits: [], deletions: [], checkIns: [] })
  })

  it('brings in habits from another device with their check-ins, newest first', () => {
    const server = remote(
      [row({ id: OTHER, name: 'Walk', created_at: T1, updated_at: T1 }), row({ created_at: T2, updated_at: T2 })],
      [checkIn('2022-09-20', 1, T1, OTHER), checkIn('2022-09-21', 0, T2, OTHER)],
    )
    const result = merge([], NO_STAMPS, server, NOW)

    expect(result.habits.map((h) => h.id)).toEqual([ID, OTHER])
    expect(result.habits[1]).toMatchObject({ name: 'Walk', createdAt: T1, log: { '2022-09-20': 1 } })
    expect(result.push).toEqual({ habits: [], deletions: [], checkIns: [] })
  })

  it('keeps the newer settings on either side', () => {
    const local = [habit({ name: 'Read here' })]
    const newerHere = merge(local, stamps({ habits: { [ID]: T2 } }), remote([row({ name: 'Read there', updated_at: T1 })]), NOW)
    expect(newerHere.habits[0].name).toBe('Read here')
    expect(newerHere.push.habits).toEqual([expect.objectContaining({ name: 'Read here', updated_at: T2 })])

    const newerThere = merge(local, stamps({ habits: { [ID]: T1 } }), remote([row({ name: 'Read there', updated_at: T2 })]), NOW)
    expect(newerThere.habits[0].name).toBe('Read there')
    expect(newerThere.push.habits).toEqual([])
    expect(newerThere.stamps.habits[ID]).toBe(T2)
  })

  it('merges check-ins day by day, including a cleared one', () => {
    const local = [habit({ log: { '2022-09-19': 1, '2022-09-21': 1 } })]
    const localStamps = stamps({
      habits: { [ID]: T0 },
      days: { [ID]: { '2022-09-19': T1, '2022-09-20': T2, '2022-09-21': T1 } },
    })
    const server = remote(
      [row()],
      [checkIn('2022-09-19', 1, T0), checkIn('2022-09-20', 1, T1), checkIn('2022-09-21', 0, T2)],
    )
    const result = merge(local, localStamps, server, NOW)

    // 19th: same value, sent again as the newer stamp; 20th: cleared here later;
    // 21st: cleared there later.
    expect(result.habits[0].log).toEqual({ '2022-09-19': 1 })
    expect(result.push.checkIns).toEqual([checkIn('2022-09-19', 1, T1), checkIn('2022-09-20', 0, T2)])
    expect(merge(result.habits, result.stamps, applied(server, result.push), NOW).push.checkIns).toEqual([])
  })

  it('deletes on the server what was deleted here later than it changed there', () => {
    const result = merge([], stamps({ deleted: { [ID]: T2 } }), remote([row({ updated_at: T1 })]), NOW)
    expect(result.habits).toEqual([])
    expect(result.push.deletions).toEqual([{ id: ID, at: T2 }])
  })

  it('brings a habit back when it was edited elsewhere after the delete here', () => {
    const result = merge([], stamps({ deleted: { [ID]: T1 } }), remote([row({ name: 'Read daily', updated_at: T2 })], [checkIn('2022-09-20', 1, T0)]), NOW)
    expect(result.habits).toEqual([expect.objectContaining({ name: 'Read daily', log: { '2022-09-20': 1 } })])
    expect(result.stamps.deleted).toEqual({})
    expect(result.push.deletions).toEqual([])
  })

  it('removes a habit deleted elsewhere after it last changed here', () => {
    const result = merge([habit({ log: { '2022-09-20': 1 } })], stamps({ habits: { [ID]: T1 } }), remote([row({ updated_at: T2, deleted_at: T2 })]), NOW)
    expect(result.habits).toEqual([])
    expect(result.stamps.deleted).toEqual({ [ID]: T2 })
    expect(result.push).toEqual({ habits: [], deletions: [], checkIns: [] })
  })

  it('forgets a deletion the server never saw', () => {
    const result = merge([], stamps({ deleted: { [ID]: T1 } }), remote(), NOW)
    expect(result.stamps.deleted).toEqual({})
    expect(result.push.deletions).toEqual([])
  })

  it('keeps a habit whose id cannot be stored on this device only', () => {
    const local = [habit({ id: 'h1', log: { '2022-09-20': 1 } })]
    const result = merge(local, NO_STAMPS, remote(), NOW)
    expect(result.habits).toEqual(local)
    expect(result.push).toEqual({ habits: [], deletions: [], checkIns: [] })
  })

  it('keeps a habit past the tables’ length checks on this device only', () => {
    const local = [habit({ name: 'x'.repeat(LIMITS.name + 1), log: { '2022-09-20': 1 } })]
    const result = merge(local, NO_STAMPS, remote(), NOW)
    expect(result.habits).toEqual(local)
    expect(result.push).toEqual({ habits: [], deletions: [], checkIns: [] })
  })

  it('counts an emoji in a name as one character, as the table does', () => {
    const result = merge([habit({ name: '🌱'.repeat(LIMITS.name) })], NO_STAMPS, remote(), NOW)
    expect(result.push.habits).toHaveLength(1)
  })
})

describe('readRemote', () => {
  it('skips rows the app cannot trust', () => {
    const habits = [
      row(),
      row({ id: 'not-a-uuid' }),
      row({ id: OTHER, name: '  ' }),
      { ...row({ id: OTHER }), days: [7] },
      { ...row({ id: OTHER }), target: -1 },
      { ...row({ id: OTHER }), updated_at: 'yesterday' },
      null,
    ]
    const checkIns = [
      checkIn('2022-09-20', 2.5, T1),
      checkIn('2022-09-23', 1, T1),
      checkIn('1999-12-31', 1, T1),
      checkIn('2022-02-30', 1, T1),
      { ...checkIn('2022-09-20', 1, T1), value: -1 },
      { ...checkIn('2022-09-20', 1, T1), value: '1' },
    ]
    const result = readRemote(habits, checkIns, '2000-01-01', '2022-09-22')
    expect(result.habits).toEqual([row()])
    expect(result.checkIns).toEqual([checkIn('2022-09-20', 2.5, T1)])
  })
})

describe('schedules', () => {
  const columns = { schedule: 'days', times: null, every_days: null, start_day: null, month_day: null }

  it('uploads an every-day or certain-days habit as a days row with no schedule settings', () => {
    const result = merge([habit({ days: [1, 3] })], NO_STAMPS, remote(), NOW)
    expect(result.push.habits[0]).toMatchObject({ ...columns, days: [1, 3] })
  })

  it('uploads each kind with only its own settings', () => {
    const cases: [Partial<Habit>, Partial<HabitRow>][] = [
      [{ schedule: { kind: 'times_week', times: 3 } }, { schedule: 'times_week', times: 3 }],
      [{ schedule: { kind: 'every', every: 3, from: '2022-09-19' } }, { schedule: 'every', every_days: 3, start_day: '2022-09-19' }],
      [{ schedule: { kind: 'amount_week' }, unit: 'km', target: 20 }, { schedule: 'amount_week', target: 20 }],
      [{ schedule: { kind: 'times_month', times: 10 } }, { schedule: 'times_month', times: 10 }],
      [{ schedule: { kind: 'month_day', day: 31 } }, { schedule: 'month_day', month_day: 31 }],
    ]
    for (const [local, expected] of cases) {
      const result = merge([habit(local)], NO_STAMPS, remote(), NOW)
      expect(result.push.habits[0]).toMatchObject({ ...columns, ...expected })
    }
  })

  it('brings in a days row exactly as a habit saved before schedules', () => {
    const result = merge([], NO_STAMPS, remote([row({ days: [3, 1] })]), NOW)
    expect(result.habits).toEqual([habit({ days: [1, 3] })])
    expect(result.habits[0]).not.toHaveProperty('schedule')
  })

  it('brings in the other kinds with their settings and no weekdays', () => {
    const fetched = row({ schedule: 'every', every_days: 2, start_day: '2022-09-01', days: [1] })
    const result = merge([], NO_STAMPS, remote([fetched]), NOW)
    expect(result.habits).toEqual([habit({ schedule: { kind: 'every', every: 2, from: '2022-09-01' } })])
  })

  it('round-trips each kind through the server unchanged', () => {
    const local = [
      habit({ schedule: { kind: 'month_day', day: 15 } }),
      habit({ id: OTHER, schedule: { kind: 'amount_week' }, unit: 'km', target: 20 }),
    ]
    const first = merge(local, NO_STAMPS, remote(), NOW)
    const elsewhere = merge([], NO_STAMPS, applied(remote(), first.push), NOW)
    expect(elsewhere.habits).toEqual(expect.arrayContaining(local))
  })

  it('stamps a change of schedule as a settings change', () => {
    const before = habit({ schedule: { kind: 'times_week', times: 3 } })
    const after = habit({ schedule: { kind: 'times_week', times: 4 } })
    expect(stampChanges([before], [after], NO_STAMPS, T1).habits).toEqual({ [ID]: T1 })
    expect(stampChanges([before], [{ ...before }], NO_STAMPS, T1).habits).toEqual({})
    expect(stampChanges([habit()], [habit({ schedule: { kind: 'days' } })], NO_STAMPS, T1).habits).toEqual({})
  })

  it('skips rows whose schedule the app cannot keep', () => {
    const bad = [
      row({ schedule: 'yearly' as HabitRow['schedule'] }),
      row({ schedule: 'times_week', times: 7 }),
      row({ schedule: 'times_week', times: null }),
      row({ schedule: 'every', every_days: 1, start_day: '2022-09-01' }),
      row({ schedule: 'every', every_days: 3, start_day: '2022-02-30' }),
      row({ schedule: 'amount_week' }),
      row({ schedule: 'times_month', times: 2.5 }),
      row({ schedule: 'month_day', month_day: 32 }),
      { ...row(), schedule: undefined },
    ]
    expect(readRemote(bad, [], '2000-01-01', '2022-09-22').habits).toEqual([])
  })
})

describe('tags', () => {
  it('uploads a habit without tags as an empty list, and one with tags as typed', () => {
    const result = merge([habit(), habit({ id: OTHER, tags: ['morning', 'deep-work'] })], NO_STAMPS, remote(), NOW)
    expect(result.push.habits.map((r) => r.tags)).toEqual([[], ['morning', 'deep-work']])
  })

  it('brings in a row with no tags exactly as a habit saved before tags', () => {
    const result = merge([], NO_STAMPS, remote([row()]), NOW)
    expect(result.habits).toEqual([habit()])
    expect(result.habits[0]).not.toHaveProperty('tags')
  })

  it('round-trips tags through the server unchanged', () => {
    const local = [habit({ tags: ['morning', 'ação'] })]
    const first = merge(local, NO_STAMPS, remote(), NOW)
    expect(merge([], NO_STAMPS, applied(remote(), first.push), NOW).habits).toEqual(local)
  })

  it('cleans fetched tags that break the rules, and skips rows whose tags are not a list of text', () => {
    const fetched = row({ tags: ['Morning', 'morning', 'two words', 'x'.repeat(31), 'focus'] })
    expect(merge([], NO_STAMPS, remote([fetched]), NOW).habits[0].tags).toEqual(['morning', 'focus'])
    const bad = [{ ...row(), tags: undefined }, { ...row(), tags: 'morning' }, { ...row(), tags: ['ok', 3] }]
    expect(readRemote(bad, [], '2000-01-01', '2022-09-22').habits).toEqual([])
  })

  it('stamps a change of tags as a settings change, and no tags as none', () => {
    const before = habit({ tags: ['morning'] })
    expect(stampChanges([before], [habit({ tags: ['evening'] })], NO_STAMPS, T1).habits).toEqual({ [ID]: T1 })
    expect(stampChanges([before], [habit()], NO_STAMPS, T1).habits).toEqual({ [ID]: T1 })
    expect(stampChanges([habit()], [habit({ tags: [] })], NO_STAMPS, T1).habits).toEqual({})
  })

  it('keeps a habit with tags beyond the limits on this device', () => {
    const tooMany = habit({ tags: Array.from({ length: LIMITS.tags + 1 }, (_, i) => `t${i}`) })
    const result = merge([tooMany], NO_STAMPS, remote(), NOW)
    expect(result.push.habits).toEqual([])
    expect(result.habits).toEqual([tooMany])
  })
})

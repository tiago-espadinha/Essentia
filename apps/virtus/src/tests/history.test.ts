import { describe, expect, it } from 'vitest'
import { addDays, type Habit } from '../domain/habits'
import { groupByMonth, HISTORY_BATCH, historyOf } from '../domain/history'

const TODAY = '2022-08-15'

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Read',
    category: 'General',
    // Local noon on the day, so the start is that day in any time zone the suite runs in.
    createdAt: new Date(2022, 7, 15, 12).toISOString(),
    days: [],
    unit: '',
    target: null,
    log: {},
    ...overrides,
  }
}

const days = (entries: { day: string }[]) => entries.map((entry) => entry.day)

describe('historyOf', () => {
  it('lists only an open today for a habit started today with no logs', () => {
    expect(historyOf(habit(), TODAY)).toEqual([{ day: TODAY, value: 0, state: 'open' }])
  })

  it('lists every due day from the start, newest first, with the empty ones missed', () => {
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 11, 12).toISOString(), log: { '2022-08-13': 1 } }), TODAY)
    expect(entries.map((entry) => [entry.day, entry.state])).toEqual([
      [TODAY, 'open'],
      ['2022-08-14', 'missed'],
      ['2022-08-13', 'done'],
      ['2022-08-12', 'missed'],
      ['2022-08-11', 'missed'],
    ])
  })

  it('skips days off with nothing logged but keeps a bonus log on one', () => {
    // Mondays and Wednesdays; 13 August is a Saturday.
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 8, 12).toISOString(), days: [1, 3], log: { '2022-08-13': 1 } }), TODAY)
    expect(entries.map((entry) => [entry.day, entry.state])).toEqual([
      [TODAY, 'open'],
      ['2022-08-13', 'done'],
      ['2022-08-10', 'missed'],
      ['2022-08-08', 'missed'],
    ])
  })

  it('keeps a day off with nothing logged when it has a note, so the note can be read and edited', () => {
    const notes = { '2022-08-13': 'Rest day' }
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 8, 12).toISOString(), days: [1, 3], askNote: true, notes }), TODAY)
    expect(entries).toContainEqual({ day: '2022-08-13', value: 0, state: null })
  })

  it('does not list a day off for a note on a habit that does not ask for notes', () => {
    const notes = { '2022-08-13': 'Rest day' }
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 8, 12).toISOString(), days: [1, 3], notes }), TODAY)
    expect(entries.map((entry) => entry.day)).not.toContain('2022-08-13')
  })

  it('starts at the oldest log when it is older than the creation day, beyond any 30-day window', () => {
    const log = { '2021-01-05': 1 }
    const entries = historyOf(habit({ log }), TODAY)
    expect(entries.at(-1)).toEqual({ day: '2021-01-05', value: 1, state: 'done' })
    expect(entries).toHaveLength(588)
  })

  it('keeps the stored day keys as they are, across daylight-saving changes', () => {
    // Europe/Lisbon changes clocks on 27 March and 30 October 2022.
    const keys = ['2022-03-26', '2022-03-27', '2022-03-28', '2022-10-29', '2022-10-30', '2022-10-31']
    const entries = historyOf(habit({ days: [0], log: Object.fromEntries(keys.map((day) => [day, 1])) }), '2022-10-31')
    expect(days(entries).filter((day) => keys.includes(day))).toEqual(keys.toReversed())
  })

  it('marks yes/no check-ins as done and leaves logged amounts without a target unmarked', () => {
    expect(historyOf(habit({ log: { [TODAY]: 1 } }), TODAY)[0]).toEqual({ day: TODAY, value: 1, state: 'done' })
    expect(historyOf(habit({ unit: 'pages', log: { [TODAY]: 3.5 } }), TODAY)[0]).toEqual({ day: TODAY, value: 3.5, state: null })
  })

  it('compares amounts with the target, an amount short of it today included', () => {
    const log = { '2022-08-13': 10, '2022-08-14': 9.99, [TODAY]: 2 }
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 13, 12).toISOString(), unit: 'pages', target: 10, log }), TODAY)
    expect(entries.map((entry) => [entry.value, entry.state])).toEqual([
      [2, 'below'],
      [9.99, 'below'],
      [10, 'met'],
    ])
  })

  it('reads a zero, negative or non-finite value as nothing logged', () => {
    const log = { '2022-08-12': 0, '2022-08-13': -1, '2022-08-14': Number.NaN, [TODAY]: 2 }
    const entries = historyOf(habit({ createdAt: new Date(2022, 7, 12, 12).toISOString(), unit: 'km', log }), TODAY)
    expect(entries.map((entry) => [entry.day, entry.value, entry.state])).toEqual([
      [TODAY, 2, null],
      ['2022-08-14', 0, 'missed'],
      ['2022-08-13', 0, 'missed'],
      ['2022-08-12', 0, 'missed'],
    ])
  })

  it('keeps a cleared day off listed while it is being edited, without a state', () => {
    const start = habit({ createdAt: new Date(2022, 7, 13, 12).toISOString(), days: [1] })
    expect(days(historyOf(start, TODAY))).toEqual([TODAY])
    expect(historyOf(start, TODAY, new Set(['2022-08-13']))).toEqual([
      { day: TODAY, value: 0, state: 'open' },
      { day: '2022-08-13', value: 0, state: null },
    ])
  })
})

describe('groupByMonth', () => {
  const entries = historyOf(habit({ days: [1], log: { '2022-08-14': 1, '2022-07-31': 1, '2021-07-31': 1 } }), TODAY)

  it('groups shown entries by month and counts the whole month', () => {
    expect(groupByMonth(entries, 1)).toEqual([{ month: '2022-08', total: 4, entries: [entries[0]] }])
    expect(groupByMonth(entries, 1000).slice(0, 2).map((month) => [month.month, month.total, month.entries.length])).toEqual([
      ['2022-08', 4, 4],
      ['2022-07', 5, 5],
    ])
    expect(groupByMonth(entries, 1000).at(-1)!.month).toBe('2021-07')
  })

  it('reveals a long history batch by batch, each day exactly once, down to the oldest', () => {
    // 2,500 consecutive days: more than two pages of the account's 1,000-row reads.
    const start = '2016-01-01'
    const log = Object.fromEntries(Array.from({ length: 2500 }, (_, i) => [addDays(start, i), 1]))
    const long = historyOf(habit({ createdAt: new Date(2016, 0, 1, 12).toISOString(), log }), addDays(start, 2499))
    const batches: string[][] = []
    let previous = 0
    for (let shown = HISTORY_BATCH; previous < long.length; shown += HISTORY_BATCH) {
      const revealed = groupByMonth(long, shown).flatMap((month) => days(month.entries))
      batches.push(revealed.slice(previous))
      previous = revealed.length
    }
    const all = batches.flat()
    expect(all).toHaveLength(2500)
    expect(new Set(all).size).toBe(2500)
    expect(all.at(-1)).toBe(start)
    expect(batches).toHaveLength(Math.ceil(2500 / HISTORY_BATCH))
  })
})

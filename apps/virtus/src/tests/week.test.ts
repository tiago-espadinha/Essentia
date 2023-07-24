import { describe, expect, it } from 'vitest'
import { logValue, streaks, toggleDay, weekOf, type Habit } from '../domain/habits'
import { tally } from '../domain/stats'
import { dailyDone, firstWeek, stripWeeks, weekCell, weekPercent, weekTally, weekTotal } from '../domain/week'

// 2022-08-15 is a Monday; "today" is Wednesday 2022-08-17. The habit started on 2022-08-01.
const today = '2022-08-17'
const week = weekOf(today)

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Read',
    category: 'General',
    createdAt: new Date(2022, 7, 1, 9).toISOString(),
    days: [],
    unit: '',
    target: null,
    log: {},
    ...overrides,
  }
}

describe('week cells', () => {
  it('marks later days, days off and progress', () => {
    const gym = habit({ days: [1, 3, 5], unit: 'min', target: 30, log: { '2022-08-15': 10, '2022-08-16': 30 } })
    expect(week.map((day) => weekCell(gym, day, today))).toEqual([
      { day: '2022-08-15', later: false, off: false, progress: 'partial' },
      { day: '2022-08-16', later: false, off: true, progress: 'done' },
      { day: '2022-08-17', later: false, off: false, progress: 'none' },
      { day: '2022-08-18', later: true, off: true, progress: 'none' },
      { day: '2022-08-19', later: true, off: false, progress: 'none' },
      { day: '2022-08-20', later: true, off: true, progress: 'none' },
      { day: '2022-08-21', later: true, off: true, progress: 'none' },
    ])
  })

  it('reads a day before the habit started as off until it is logged', () => {
    const read = habit()
    expect(weekCell(read, '2022-07-25', today)).toMatchObject({ off: true, progress: 'none' })
    const backfilled = toggleDay(read, '2022-07-25')
    expect(weekCell(backfilled, '2022-07-25', today)).toMatchObject({ off: false, progress: 'done' })
    // The start moved back, so the days between count as missed.
    expect(weekTally([backfilled], '2022-07-25', today)).toEqual({ done: 1, due: 7 })
  })
})

describe('editing past days', () => {
  it('sets, clears and types any past day without touching the others', () => {
    let read = toggleDay(habit({ log: { '2022-08-17': 1 } }), '2022-08-02')
    expect(read.log).toEqual({ '2022-08-02': 1, '2022-08-17': 1 })
    read = toggleDay(read, '2022-08-02')
    expect(read.log).toEqual({ '2022-08-17': 1 })
    const water = logValue(logValue(habit({ unit: 'glasses', target: 8 }), '2022-08-03', 1.5), '2022-08-03', 6)
    expect(water.log).toEqual({ '2022-08-03': 6 })
    expect(logValue(water, '2022-08-03', 0).log).toEqual({})
  })

  it('gives a day off logged no credit in streaks or rates', () => {
    const gym = habit({ days: [1, 3, 5], log: { '2022-08-15': 1 } })
    const bonus = toggleDay(gym, '2022-08-16')
    expect(streaks(bonus, today)).toEqual(streaks(gym, today))
    expect(tally(bonus, '2022-08-15', today)).toEqual(tally(gym, '2022-08-15', today))
    expect(weekTally([bonus], week[0], today)).toEqual(weekTally([gym], week[0], today))
  })
})

describe('week totals', () => {
  it('sums an amount, days off included, against its daily goal', () => {
    const run = habit({ unit: 'min', target: 30, log: { '2022-08-15': 20.1, '2022-08-16': 30.2, '2022-08-14': 99 } })
    expect(weekTotal(run, week)).toEqual({ kind: 'amount', total: 50.3, target: 30 })
    expect(weekTotal(habit({ unit: 'min', days: [1], log: { '2022-08-16': 5 } }), week)).toEqual({ kind: 'amount', total: 5, target: null })
  })

  it('counts done of due days, later due days included', () => {
    expect(weekTotal(habit({ log: { '2022-08-15': 1, '2022-08-16': 1 } }), week)).toEqual({ kind: 'days', done: 2, due: 7, everyDay: true })
    expect(weekTotal(habit({ days: [1, 3, 5], log: { '2022-08-15': 1, '2022-08-16': 1 } }), week)).toEqual({ kind: 'days', done: 1, due: 3, everyDay: false })
  })

  it('leaves out the days before a habit started, as its cells show them off', () => {
    const fromWednesday = habit({ createdAt: new Date(2022, 7, 17, 9).toISOString() })
    expect(weekTotal(fromWednesday, week)).toEqual({ kind: 'days', done: 0, due: 5, everyDay: true })
    expect(weekTotal(habit({ createdAt: new Date(2022, 7, 22, 9).toISOString() }), week)).toEqual({ kind: 'days', done: 0, due: 0, everyDay: true })
  })
})

describe('daily footer and week completion', () => {
  const read = habit({ log: { '2022-08-15': 1, '2022-08-17': 1 } })
  const gym = habit({ id: 'g', days: [1, 3, 5], log: { '2022-08-15': 1 } })

  it('counts habits done of those due per day, today with the open ones', () => {
    expect(dailyDone([read, gym], week, today)).toEqual([
      { done: 2, due: 2 },
      { done: 0, due: 1 },
      { done: 1, due: 2 },
      null,
      null,
      null,
      null,
    ])
  })

  it('leaves a day with nothing due empty', () => {
    expect(dailyDone([gym], ['2022-08-16'], today)).toEqual([null])
  })

  it('rates a week as Stats does: an open today is not yet missed', () => {
    expect(weekTally([read, gym], week[0], today)).toEqual({ done: 3, due: 4 })
    expect(weekPercent([read, gym], week[0], today)).toBe(75)
    expect(weekPercent([read], '2022-08-22', today)).toBeNull()
  })

  it('agrees with tally over a whole past week', () => {
    const last = '2022-08-08'
    const run = habit({ log: { '2022-08-08': 1, '2022-08-10': 1, '2022-08-14': 1 } })
    expect(weekTally([run], last, today)).toEqual(tally(run, last, '2022-08-14'))
  })
})

describe('week range', () => {
  it('lists ten Mondays ending with this week', () => {
    const weeks = stripWeeks(today)
    expect(weeks).toHaveLength(10)
    expect(weeks.at(-1)).toBe('2022-08-15')
    expect(weeks[0]).toBe('2022-06-13')
  })

  it('reaches back to the older of the strip and the oldest habit', () => {
    expect(firstWeek([habit()], today)).toBe('2022-06-13')
    expect(firstWeek([habit({ log: { '2022-03-02': 1 } })], today)).toBe('2022-02-28')
  })
})

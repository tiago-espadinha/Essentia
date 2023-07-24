import { describe, expect, it } from 'vitest'
import { type Habit } from '../domain/habits'
import { addMonths, firstMonth, habitMonths, MAX_DOTS, monthDays, monthHeat, monthWeeks } from '../domain/month'
import { dayTally, heatmap, withStarts } from '../domain/stats'

// "Today" is Wednesday 2022-08-17; the habits started on 2022-08-01.
const today = '2022-08-17'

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

const daily = habit({ id: 'a', name: 'Stretch', category: 'Health', log: { '2022-08-02': 1, '2022-08-03': 1, '2022-08-16': 1 } })
const gym = habit({ id: 'b', name: 'Gym', category: 'Fitness', days: [1, 3, 5], log: { '2022-08-01': 1, '2022-08-06': 1, '2022-08-17': 1 } })
const pages = habit({ id: 'c', name: 'Pages', category: 'Mind', unit: 'pages', target: 20, log: { '2022-08-02': 20, '2022-08-03': 8 } })
const habits = [daily, gym, pages]

describe('month calendar', () => {
  it('steps months across years', () => {
    expect(addMonths('2022-12', 1)).toBe('2023-01')
    expect(addMonths('2022-01', -1)).toBe('2021-12')
    expect(addMonths('2022-08', -20)).toBe('2020-12')
  })

  it('lists every day, leap February included', () => {
    expect(monthDays('2022-08')).toHaveLength(31)
    expect(monthDays('2024-02').at(-1)).toBe('2024-02-29')
    expect(monthDays('2023-02').at(-1)).toBe('2023-02-28')
  })

  it('lays the month out Monday first, padded with the months either side', () => {
    // 1 August 2022 is a Monday; 1 May 2022 a Sunday.
    expect(monthWeeks('2022-08')[0]).toEqual(['2022-08-01', '2022-08-02', '2022-08-03', '2022-08-04', '2022-08-05', '2022-08-06', '2022-08-07'])
    expect(monthWeeks('2022-08').at(-1)).toEqual(['2022-08-29', '2022-08-30', '2022-08-31', null, null, null, null])
    const may = monthWeeks('2022-05')
    expect(may[0]).toEqual([null, null, null, null, null, null, '2022-05-01'])
    expect(may).toHaveLength(6)
  })
})

describe('month completion', () => {
  it('matches stats.ts for every day: the same tally and level as the heatmap', () => {
    const month = monthHeat(habits, '2022-08', today)
    const map = new Map(heatmap(habits, today, 12).map((item) => [item.day, item]))
    const started = withStarts(habits)
    for (const item of month) {
      expect(item.tally).toEqual(item.day > today ? { done: 0, due: 0 } : dayTally(started, item.day, today))
      // The heatmap ends with this week.
      if (item.day <= '2022-08-21') expect({ day: item.day, tally: item.tally, level: item.level }).toEqual(map.get(item.day))
    }
  })

  it('shades by the share done, leaves later days and an open today out', () => {
    const month = new Map(monthHeat(habits, '2022-08', today).map((item) => [item.day, item]))
    expect(month.get('2022-08-02')).toMatchObject({ tally: { done: 2, due: 2 }, level: 4 })
    expect(month.get('2022-08-03')).toMatchObject({ tally: { done: 1, due: 3 }, level: 2 })
    expect(month.get('2022-08-04')).toMatchObject({ tally: { done: 0, due: 2 }, level: 0 })
    // Today: Gym is done, the others still open, so they do not count against it.
    expect(month.get(today)).toMatchObject({ tally: { done: 1, due: 1 }, level: 4 })
    expect(month.get('2022-08-18')).toMatchObject({ tally: { done: 0, due: 0 }, level: null })
  })

  it('dots the categories with a habit done that day, a day off included, in the sidebar order', () => {
    const month = new Map(monthHeat(habits, '2022-08', today).map((item) => [item.day, item.categories]))
    expect(month.get('2022-08-02')).toEqual(['Health', 'Mind'])
    // Gym on a Saturday is a day off, but it was done.
    expect(month.get('2022-08-06')).toEqual(['Fitness'])
    // 8 of 20 pages is not done.
    expect(month.get('2022-08-03')).toEqual(['Health'])
    expect(month.get('2022-08-04')).toEqual([])
  })

  it(`shows at most ${MAX_DOTS} dots`, () => {
    const many = ['A', 'B', 'C', 'D'].map((category, i) => habit({ id: category, category, log: { [today]: 1 }, name: String(i) }))
    expect(monthHeat(many, '2022-08', today).find((item) => item.day === today)?.categories).toEqual(['A', 'B', 'C'])
  })
})

describe('habit by day', () => {
  it('reads each day of each habit and counts due days done up to today', () => {
    const [stretch, gymRow] = habitMonths([daily, gym], '2022-08', today)
    expect(stretch.states).toHaveLength(31)
    expect(stretch.states.slice(0, 4)).toEqual(['missed', 'done', 'done', 'missed'])
    expect(stretch.states[16]).toBe('open')
    expect(stretch.states[17]).toBe('later')
    // 1–16 August are due and three were done; today is still open.
    expect(stretch.tally).toEqual({ done: 3, due: 16 })
    expect(gymRow.states.slice(0, 7)).toEqual(['done', 'off', 'missed', 'off', 'missed', 'done', 'off'])
    // Mondays, Wednesdays and Fridays from the 1st to the 17th: 8 due, 2 of them done; the Saturday is a bonus.
    expect(gymRow.tally).toEqual({ done: 2, due: 8 })
  })
})

describe('first month', () => {
  it('reaches back to the oldest habit, and no further than this month without one', () => {
    expect(firstMonth([], today)).toBe('2022-08')
    expect(firstMonth([habit({ log: { '2022-03-30': 1 } }), habit()], today)).toBe('2022-03')
  })
})

import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { addDays, daysBetween, streaks } from '../domain/habits'
import { amountLevel, bestStreaks, categoryTallies, checkInsSince, dayState, dayTally, firstYear, habitHeat, heatmap, heatMonths, heatWeeks, percent, strength, summarize, tally, todayOverview, weeklyTrend, withStarts, yearDays, yearHeat, yearWeeks } from '../domain/stats'

// 2022-08-15 is a Monday.
const today = '2022-08-15'

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Read',
    category: 'General',
    createdAt: new Date(2022, 7, 8, 9).toISOString(),
    days: [],
    unit: '',
    target: null,
    log: {},
    ...overrides,
  }
}

const checked = (...days: string[]) => Object.fromEntries(days.map((day) => [day, 1]))

describe('tally', () => {
  it('counts due days since the habit started, leaving an open today out', () => {
    // Created on the 8th: 7 due days before today.
    expect(tally(habit({ log: checked('2022-08-13', '2022-08-14') }), '2022-08-01', today)).toEqual({ done: 2, due: 7 })
  })

  it('counts today once it is done', () => {
    expect(tally(habit({ log: checked(today) }), '2022-08-15', today)).toEqual({ done: 1, due: 1 })
  })

  it('counts only scheduled days and leaves bonus check-ins out', () => {
    // Mon/Wed/Fri from the 8th: the 8th, 10th and 12th; the 13th is a bonus.
    const custom = habit({ days: [1, 3, 5], log: checked('2022-08-08', '2022-08-13') })
    expect(tally(custom, '2022-08-01', today)).toEqual({ done: 1, due: 3 })
  })

  it('counts a numeric day only at its target', () => {
    const pages = habit({ unit: 'pages', target: 20, log: { '2022-08-13': 25, '2022-08-14': 5 } })
    expect(tally(pages, '2022-08-13', today)).toEqual({ done: 1, due: 2 })
  })

  it('rounds to a percent, or null with nothing due', () => {
    expect(percent({ done: 2, due: 3 })).toBe(67)
    expect(percent({ done: 0, due: 0 })).toBeNull()
  })
})

describe('summarize', () => {
  it('collects streaks, check-ins, the last 30 days and weekday counts', () => {
    const summary = summarize(habit({ log: checked('2022-08-13', '2022-08-14', today) }), today)
    expect(summary).toMatchObject({ current: 3, longest: 3, checkIns: 3, last30: { done: 3, due: 8 }, amounts: null })
    // Saturday, Sunday and Monday.
    expect(summary.byWeekday).toEqual([1, 1, 0, 0, 0, 0, 1])
  })

  it('adds amounts for a numeric habit', () => {
    const summary = summarize(habit({ unit: 'pages', log: { '2022-08-13': 10, '2022-08-14': 25 } }), today)
    expect(summary.amounts).toEqual({ total: 35, average: 17.5, best: 25 })
  })
})

describe('dayState', () => {
  const custom = habit({ days: [1, 3, 5], log: checked('2022-08-10', '2022-08-13') })

  it('reads each kind of day', () => {
    expect(dayState(custom, '2022-08-10', today)).toBe('done')
    expect(dayState(custom, '2022-08-12', today)).toBe('missed')
    expect(dayState(custom, '2022-08-11', today)).toBe('off')
    expect(dayState(custom, '2022-08-13', today)).toBe('done')
    expect(dayState(custom, today, today)).toBe('open')
    expect(dayState(custom, '2022-08-17', today)).toBe('later')
    expect(dayState(custom, '2022-08-01', today)).toBe('off')
  })
})

describe('dashboard figures', () => {
  const daily = habit({ id: 'a', category: 'Health', log: checked('2022-08-13', '2022-08-14') })
  const weekend = habit({ id: 'b', category: 'Social', days: [0, 6], log: checked('2022-08-13') })

  it('tallies one day across habits', () => {
    const started = withStarts([daily, weekend])
    expect(dayTally(started, '2022-08-14', today)).toEqual({ done: 1, due: 2 })
    expect(dayTally(started, today, today)).toEqual({ done: 0, due: 0 })
  })

  it('builds twelve Monday-first weeks with a level per day', () => {
    const days = heatmap([daily, weekend], today)
    expect(days).toHaveLength(84)
    expect(days[0].day).toBe('2022-05-30')
    expect(days.at(-1)!.day).toBe('2022-08-21')
    const level = (day: string) => days.find((item) => item.day === day)!.level
    expect(level('2022-08-13')).toBe(4)
    expect(level('2022-08-14')).toBe(2)
    expect(level('2022-08-09')).toBe(0)
    expect(level('2022-08-01')).toBeNull()
    expect(level(today)).toBeNull()
    expect(level('2022-08-20')).toBeNull()
  })

  it('builds fifteen weeks for the sidebar, ending with the same week', () => {
    const days = heatmap([daily, weekend], today, 15)
    expect(days).toHaveLength(105)
    expect(days[0].day).toBe('2022-05-09')
    expect(days.at(-1)!.day).toBe('2022-08-21')
  })

  it('sums the heatmap by week, for its table', () => {
    const weeks = heatWeeks(heatmap([daily, weekend], today))
    expect(weeks).toHaveLength(12)
    expect(weeks[0]).toEqual({ start: '2022-05-30', tally: { done: 0, due: 0 }, full: 0 })
    // Both created on 8 August: the daily habit 2 of 7, the weekend one 1 of 2; only the 13th has both.
    expect(weeks.at(-2)).toEqual({ start: '2022-08-08', tally: { done: 3, due: 9 }, full: 1 })
    expect(weeks.at(-1)).toEqual({ start: today, tally: { done: 0, due: 0 }, full: 0 })
  })

  it('tallies by category and finds the best streaks', () => {
    expect(categoryTallies([daily, weekend], '2022-08-01', today)).toEqual([
      { category: 'Health', tally: { done: 2, due: 7 } },
      { category: 'Social', tally: { done: 1, due: 2 } },
    ])
    const best = bestStreaks([daily, weekend], today)
    expect(best.current).toMatchObject({ habit: { id: 'a' }, days: 2 })
    expect(best.longest).toMatchObject({ habit: { id: 'a' }, days: 2 })
    expect(bestStreaks([], today)).toEqual({ current: null, longest: null })
  })

  it('counts check-ins in a range', () => {
    expect(checkInsSince([daily, weekend], '2022-08-14', today)).toBe(1)
    expect(checkInsSince([daily, weekend], '2022-08-01', today)).toBe(3)
  })
})

describe('strength', () => {
  // The worked examples of the score proposal: 30 days to Sunday 2023-05-28, Sundays as bonus days.
  const end = '2023-05-28'
  const first = addDays(end, -29)
  const month = daysBetween(first, end)
  const started = (overrides: Partial<Habit>, from = first) =>
    habit({ createdAt: new Date(`${from}T09:00`).toISOString(), ...overrides })
  /** One log entry for each day `amount` returns a value for, by day index. */
  const logBy = (amount: (index: number, day: string) => number | null, days = month): Habit['log'] => {
    const log: Habit['log'] = {}
    days.forEach((day, index) => {
      const value = amount(index, day)
      if (value !== null) log[day] = value
    })
    return log
  }
  const on = (...weekdays: number[]) => (_: number, day: string) => (weekdays.includes(new Date(`${day}T12:00`).getDay()) ? 1 : null)
  const glasses = { unit: 'glasses', target: 8 }

  const cases: [string, Habit, { current: number; longest: number }, number | null][] = [
    ['daily, never missed', started({ log: logBy(() => 1) }), { current: 30, longest: 30 }, 100],
    ['daily, one miss 3 days ago', started({ log: logBy((i) => (i === 26 ? null : 1)) }), { current: 3, longest: 26 }, 95],
    ['daily, one miss 25 days ago', started({ log: logBy((i) => (i === 4 ? null : 1)) }), { current: 25, longest: 25 }, 98],
    ['daily, 20 done then 10 missed', started({ log: logBy((i) => (i < 20 ? 1 : null)) }), { current: 0, longest: 20 }, 53],
    ['daily, 10 missed then 20 done', started({ log: logBy((i) => (i >= 10 ? 1 : null)) }), { current: 20, longest: 20 }, 81],
    ['Mon/Wed/Fri, every due day done', started({ days: [1, 3, 5], log: logBy(on(1, 3, 5)) }), { current: 12, longest: 12 }, 100],
    ['Mon/Wed/Fri plus bonus Sundays', started({ days: [1, 3, 5], log: logBy(on(0, 1, 3, 5)) }), { current: 12, longest: 12 }, 100],
    ['8 glasses, 6 most days and 8 every third', started({ ...glasses, log: logBy((i) => (i % 3 === 0 ? 8 : 6)) }), { current: 0, longest: 1 }, 83],
    ['8 glasses every day', started({ ...glasses, log: logBy(() => 8) }), { current: 30, longest: 30 }, 100],
    ['numeric without a target, any amount', started({ unit: 'pages', log: logBy((i) => 1 + (i % 5)) }), { current: 30, longest: 30 }, 100],
    ['new habit, 3 days, all done', started({ log: logBy(() => 1, month.slice(-3)) }, addDays(end, -2)), { current: 3, longest: 3 }, null],
    ['daily, every other day', started({ log: logBy((i) => (i % 2 === 0 ? 1 : null)) }), { current: 1, longest: 1 }, 52],
  ]

  it.each(cases)('scores %s as in the proposal', (_, subject, runs, expected) => {
    // The streaks pin each fixture to the proposal's table before the score is read.
    expect(streaks(subject, end)).toEqual(runs)
    expect(strength(subject, end)).toBe(expected)
  })

  it('leaves an open today out and counts it once done', () => {
    const week = daysBetween(addDays(end, -7), addDays(end, -1))
    const open = started({ log: logBy(() => 1, week) }, week[0])
    expect(strength(open, end)).toBe(100)
    // Once done, today is the newest due day: a missed week before it still shows.
    const late = started({ log: { [end]: 1 } }, week[0])
    expect(strength(late, end)).toBe(15)
  })

  it('gives a bonus day nothing', () => {
    const weekdays = started({ days: [1, 2, 3, 4, 5], log: logBy(on(0)) })
    expect(strength(weekdays, end)).toBe(0)
  })

  it('needs 7 due days, counting only scheduled ones', () => {
    expect(strength(started({ log: logBy(() => 1, month.slice(-6)) }, addDays(end, -5)), end)).toBeNull()
    expect(strength(started({ log: logBy(() => 1, month.slice(-7)) }, addDays(end, -6)), end)).toBe(100)
    // Mon/Wed/Fri over two weeks: six due days.
    expect(strength(started({ days: [1, 3, 5] }, addDays(end, -13)), end)).toBeNull()
  })

  it('weighs a recent miss more than an old one', () => {
    const recent = started({ log: logBy((i) => (i === 28 ? null : 1)) })
    const old = started({ log: logBy((i) => (i === 1 ? null : 1)) })
    expect(strength(recent, end)!).toBeLessThan(strength(old, end)!)
  })
})

describe('todayOverview', () => {
  it('reads today and the three longest current streaks from the log', () => {
    const glasses = { unit: 'glasses', target: 8 }
    const habits = [
      habit({ name: 'Read', log: checked('2022-08-12', '2022-08-13', '2022-08-14', today) }),
      habit({ id: 'b', name: 'Walk', log: checked('2022-08-14') }),
      habit({ id: 'c', name: 'Gym', days: [3], log: {} }),
      habit({ id: 'd', name: 'Water', ...glasses, log: { '2022-08-13': 8, '2022-08-14': 8, [today]: 5 } }),
      habit({ id: 'e', name: 'Stretch', log: checked('2022-08-14', today) }),
    ]
    const overview = todayOverview(habits, today)
    // Gym (Wednesdays) is not due on a Monday; Read and Stretch are done, Water is under way.
    expect({ due: overview.due, done: overview.done, partial: overview.partial }).toEqual({ due: 4, done: 2, partial: 1 })
    // Read 4, Water 2 (today still open), Stretch 2, Walk 1: the top three, longest first, ties in list order.
    expect(overview.streaks.map((item) => [item.habit.name, item.days])).toEqual([['Read', 4], ['Water', 2], ['Stretch', 2]])
  })

  it('has nothing due and no streaks without habits, and leaves out a habit with no current streak', () => {
    expect(todayOverview([], today)).toEqual({ due: 0, done: 0, partial: 0, streaks: [] })
    expect(todayOverview([habit({ log: checked('2022-08-10') })], today).streaks).toEqual([])
  })
})

describe('year', () => {
  it('lays out a leap year in Monday-first weeks, padded either side', () => {
    expect(yearDays(2020)).toHaveLength(366)
    expect(yearDays(2022)).toHaveLength(365)
    expect(yearDays(2020)).toContain('2020-02-29')
    // 1 January 2020 was a Wednesday and 31 December a Thursday.
    const weeks = yearWeeks(2020)
    expect(weeks).toHaveLength(53)
    expect(weeks[0]).toEqual([null, null, '2020-01-01', '2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05'])
    expect(weeks.at(-1)).toEqual(['2020-12-28', '2020-12-29', '2020-12-30', '2020-12-31', null, null, null])
    expect(weeks.flat().filter(Boolean)).toEqual(yearDays(2020))
  })

  it('starts a year on a Monday with no padding', () => {
    // 1 January 2024 was a Monday.
    expect(yearWeeks(2024)[0][0]).toBe('2024-01-01')
  })

  it('shades every day of the year as the heatmap does, later days blank', () => {
    const daily = habit({ log: checked('2022-08-13', '2022-08-14') })
    const days = yearHeat([daily], 2022, today)
    expect(days).toHaveLength(365)
    const level = (day: string) => days.find((item) => item.day === day)!.level
    expect(level('2022-08-01')).toBeNull()
    expect(level('2022-08-09')).toBe(0)
    expect(level('2022-08-13')).toBe(4)
    expect(level('2022-12-01')).toBeNull()
    expect(days.find((item) => item.day === '2022-08-13')).toEqual(heatmap([daily], today).find((item) => item.day === '2022-08-13'))
  })

  it('reaches back to the oldest habit’s start year', () => {
    expect(firstYear([], today)).toBe(2022)
    expect(firstYear([habit(), habit({ log: checked('2020-12-31') })], today)).toBe(2020)
  })

  it('sums a heatmap by month, for its table', () => {
    const months = heatMonths(yearHeat([habit({ log: checked('2022-08-13', '2022-08-14') })], 2022, today))
    expect(months).toHaveLength(12)
    expect(months[0]).toEqual({ month: '2022-01', tally: { done: 0, due: 0 }, full: 0 })
    // Created on 8 August: due 8 to 14 August, an open today left out.
    expect(months[7]).toEqual({ month: '2022-08', tally: { done: 2, due: 7 }, full: 2 })
  })
})

describe('habit heatmap', () => {
  it('leaves the days before a habit created mid-year blank, not missed', () => {
    const late = habit({ createdAt: new Date(2022, 5, 15, 9).toISOString(), log: checked('2022-06-16') })
    const days = habitHeat(late, yearDays(2022), today)
    const level = (day: string) => days.find((item) => item.day === day)!.level
    expect(level('2022-06-14')).toBeNull()
    expect(level('2022-06-15')).toBe(0)
    expect(level('2022-06-16')).toBe(4)
    expect(level(today)).toBeNull()
    expect(level('2022-08-16')).toBeNull()
    expect(days.filter((item) => item.level !== null)).toHaveLength(61)
  })

  it('shows days off blank and a bonus log on one shaded', () => {
    const weekdays = habit({ days: [1, 2, 3, 4, 5], log: checked('2022-08-13') })
    const days = habitHeat(weekdays, daysBetween('2022-08-08', '2022-08-14'), today)
    expect(days.map((item) => item.level)).toEqual([0, 0, 0, 0, 0, 4, null])
    expect(days[5].tally).toEqual({ done: 0, due: 0 })
  })

  it('shades an amount with a goal in steps of it', () => {
    expect([0, 4, 5, 9.99, 10, 14.99, 15, 40].map((value) => amountLevel(value, 10, 40))).toEqual([0, 1, 2, 2, 3, 3, 4, 4])
  })

  it('shades an amount without a goal by its share of the largest one shown', () => {
    expect([0, 0.5, 10, 11, 20, 21, 30, 40].map((value) => amountLevel(value, null, 40))).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
    const pages = habit({ unit: 'pages', log: { '2022-08-12': 5, '2022-08-13': 20, '2022-08-14': 10 } })
    expect(habitHeat(pages, ['2022-08-11', '2022-08-12', '2022-08-13', '2022-08-14'], today).map((item) => [item.level, item.value])).toEqual([
      [0, 0],
      [1, 5],
      [4, 20],
      [2, 10],
    ])
  })

  it('shades a part day pale and a day over the goal darkest', () => {
    const pages = habit({ unit: 'pages', target: 20, log: { '2022-08-12': 5, '2022-08-13': 20, '2022-08-14': 30 } })
    expect(habitHeat(pages, ['2022-08-11', '2022-08-12', '2022-08-13', '2022-08-14'], today).map((item) => item.level)).toEqual([0, 1, 3, 4])
  })
})

describe('weeklyTrend', () => {
  it('averages an amount a day per week, from the start, leaving an open today out', () => {
    const pages = habit({ unit: 'pages', target: 20, log: { '2022-08-09': 10, '2022-08-10': 31, '2022-08-14': 15 } })
    const trend = weeklyTrend(pages, today)
    expect(trend).toHaveLength(16)
    expect(trend[0].start).toBe('2022-05-02')
    expect(trend.at(-1)!.start).toBe(today)
    expect(trend.at(-3)!.value).toBeNull()
    // 8 to 14 August: 56 pages over 7 days.
    expect(trend.at(-2)!.value).toBe(8)
    expect(trend.at(-1)!.value).toBeNull()
    expect(weeklyTrend(habit({ unit: 'pages', log: { [today]: 12 } }), today).at(-1)!.value).toBe(12)
  })

  it('averages a habit not due every day over its due or logged days only', () => {
    // Due Monday, Wednesday and Friday at 20 a day: 48 pages over the three due days and Saturday's bonus.
    const pages = habit({ days: [1, 3, 5], unit: 'pages', target: 20, log: { '2022-08-08': 20, '2022-08-10': 20, '2022-08-13': 8 } })
    expect(weeklyTrend(pages, today, 2)).toEqual([{ start: '2022-08-08', value: 12 }, { start: today, value: null }])
  })

  it('gives a yes/no habit its percent of due days done', () => {
    const trend = weeklyTrend(habit({ days: [1, 3, 5], log: checked('2022-08-08', '2022-08-13') }), today, 2)
    // Due Monday, Wednesday and Friday: Monday done; Saturday is a bonus day.
    expect(trend).toEqual([{ start: '2022-08-08', value: 33 }, { start: today, value: null }])
  })
})

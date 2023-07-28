import { describe, expect, it } from 'vitest'
import { badges } from '../domain/badges'
import {
  applyDraft,
  createHabit,
  describeSchedule,
  groupForToday,
  isDone,
  isDue,
  isScheduled,
  periodProgress,
  streaks,
  streakUnit,
  type Habit,
  type HabitDraft,
  type Schedule,
  weekOf,
} from '../domain/habits'
import { habitMonths } from '../domain/month'
import { bestStreaks, dayState, dayTally, habitHeat, strength, tally, todayOverview, weeklyTrend, withStarts } from '../domain/stats'
import { weekCell, weekTotal } from '../domain/week'

// 2022-08-15 is a Monday; 2022-07-04 too.
const today = '2022-08-15'

function habit(schedule: Schedule, overrides: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Run',
    category: 'General',
    createdAt: new Date(2022, 6, 4, 9).toISOString(),
    days: [],
    schedule,
    unit: '',
    target: null,
    log: {},
    ...overrides,
  }
}

const checked = (...days: string[]) => Object.fromEntries(days.map((day) => [day, 1]))

describe('due days of the day kinds', () => {
  it('is due every N days counting from the start day, never before it', () => {
    const every3 = habit({ kind: 'every', every: 3, from: '2022-08-01' })
    const due = ['2022-07-29', '2022-08-01', '2022-08-02', '2022-08-04', '2022-08-13', '2022-08-14', '2022-08-16'].filter((day) =>
      isScheduled(every3, day),
    )
    expect(due).toEqual(['2022-08-01', '2022-08-04', '2022-08-13', '2022-08-16'])
  })

  it('is due on day N of a month, or on its last day when the month is shorter', () => {
    const on31 = habit({ kind: 'month_day', day: 31 })
    expect(['2022-02-28', '2024-02-28', '2024-02-29', '2022-04-30', '2022-08-30', '2022-08-31'].filter((day) => isScheduled(on31, day))).toEqual([
      '2022-02-28',
      '2024-02-29',
      '2022-04-30',
      '2022-08-31',
    ])
    expect(isScheduled(habit({ kind: 'month_day', day: 15 }), today)).toBe(true)
  })

  it('counts streaks in due days', () => {
    const every3 = habit({ kind: 'every', every: 3, from: '2022-08-01' }, { log: checked('2022-08-01', '2022-08-04', '2022-08-07', '2022-08-10', '2022-08-13') })
    expect(streaks(every3, today)).toEqual({ current: 5, longest: 5 })
    expect(streakUnit(every3)).toBe('d')
    const missed = { ...every3, log: checked('2022-08-01', '2022-08-04', '2022-08-10', '2022-08-13') }
    expect(streaks(missed, today)).toEqual({ current: 2, longest: 2 })
  })
})

describe('times a week', () => {
  // Two a week from Monday 4 July. The week of 11 July is missed; 24 and 31 July are Sundays.
  const twice = habit(
    { kind: 'times_week', times: 2 },
    {
      log: checked(
        '2022-07-05', '2022-07-07',
        '2022-07-12',
        '2022-07-18', '2022-07-24',
        '2022-07-26', '2022-07-31',
        '2022-08-02', '2022-08-03',
        '2022-08-08', '2022-08-14',
      ),
    },
  )

  it('counts a week Monday to Sunday', () => {
    expect(periodProgress(twice, '2022-07-24')).toEqual({ start: '2022-07-18', end: '2022-07-24', done: 2, goal: 2, met: true })
    expect(periodProgress(twice, '2022-07-25')).toMatchObject({ start: '2022-07-25', end: '2022-07-31', done: 2 })
  })

  it('counts streaks in weeks met; the open week does not break one', () => {
    expect(streaks(twice, today)).toEqual({ current: 4, longest: 4 })
    expect(streakUnit(twice)).toBe('wk')
  })

  it('has no due day: it stays due until the week is met', () => {
    expect(isScheduled(twice, today)).toBe(false)
    expect(isDue(twice, today)).toBe(true)
    expect(isDue(twice, '2022-08-14')).toBe(false)
    const met = { ...twice, log: { ...twice.log, ...checked('2022-08-15') } }
    expect(groupForToday([twice], today).due).toEqual([twice])
    expect(groupForToday([met], today).done).toEqual([met])
    const once = habit({ kind: 'times_week', times: 1 }, { log: checked('2022-08-14') })
    // Met last week; this week still needs one.
    expect(groupForToday([once], today).due).toEqual([once])
  })

  it('leaves no day off in the week editor and none missed in the month', () => {
    expect(weekCell(twice, '2022-08-10', today).off).toBe(false)
    expect(weekCell(twice, '2022-07-03', today).off).toBe(true)
    expect(dayState(twice, '2022-08-10', today)).toBe('off')
    expect(dayState(twice, '2022-08-08', today)).toBe('done')
    expect(dayState(twice, today, today)).toBe('open')
  })

  it('totals the week as done days of the goal', () => {
    expect(weekTotal(twice, weekOf('2022-08-08'))).toEqual({ kind: 'times', done: 2, goal: 2 })
  })

  it('rates each week as its done days, up to the goal, of the goal', () => {
    const triple = habit(
      { kind: 'times_week', times: 3 },
      // Created on Saturday 6 August: its first week has 2 days, so it asks for 2.
      { createdAt: new Date(2022, 7, 6, 9).toISOString(), log: checked('2022-08-06', '2022-08-08', '2022-08-09', '2022-08-10', '2022-08-11') },
    )
    // First week 1 of 2; next 3 of 3 (a fourth day adds nothing); the open week counts nothing yet.
    expect(tally(triple, '2022-08-01', today)).toEqual({ done: 4, due: 5 })
    const logged = { ...triple, log: { ...triple.log, ...checked(today) } }
    expect(tally(logged, '2022-08-01', today)).toEqual({ done: 5, due: 6 })
  })

  it('weighs each finished week in strength, from four weeks', () => {
    // Shares newest first: 1, 1, 1, 1, ½, 1 with a half-life of 4 weeks.
    expect(strength(twice, today)).toBe(94)
    expect(strength(twice, '2022-07-31')).toBe(89)
    expect(strength(twice, '2022-07-24')).toBeNull()
  })

  it('counts on a day only where it is logged, so it never shades a day missed', () => {
    const started = withStarts([twice])
    expect(dayTally(started, '2022-08-08', today)).toEqual({ done: 1, due: 1 })
    expect(dayTally(started, '2022-08-09', today)).toEqual({ done: 0, due: 0 })
  })

  it('trends the share of the week reached', () => {
    const trend = weeklyTrend(twice, today)
    expect(trend.at(-2)).toEqual({ start: '2022-08-08', value: 100 })
    expect(trend.at(-1)).toEqual({ start: '2022-08-15', value: 0 })
    expect(trend.find((week) => week.start === '2022-07-11')).toEqual({ start: '2022-07-11', value: 50 })
  })

  it('counts a numeric day only once it reaches the daily goal', () => {
    const pages = habit({ kind: 'times_week', times: 2 }, { unit: 'pages', target: 20, log: { '2022-08-08': 25, '2022-08-09': 10 } })
    expect(isDone(pages, '2022-08-08')).toBe(true)
    expect(isDone(pages, '2022-08-09')).toBe(false)
    expect(periodProgress(pages, '2022-08-08').done).toBe(1)
  })
})

describe('times a month', () => {
  // Three a month from 10 May: May falls short, June ends on the 30th, July starts on the 1st.
  const thrice = habit(
    { kind: 'times_month', times: 3 },
    {
      createdAt: new Date(2022, 4, 10, 9).toISOString(),
      log: checked('2022-05-12', '2022-05-20', '2022-06-01', '2022-06-15', '2022-06-30', '2022-07-01', '2022-07-15', '2022-07-31', '2022-08-02'),
    },
  )

  it('counts streaks in months met, from the calendar month', () => {
    expect(periodProgress(thrice, '2022-06-30')).toEqual({ start: '2022-06-01', end: '2022-06-30', done: 3, goal: 3, met: true })
    expect(streaks(thrice, today)).toEqual({ current: 2, longest: 2 })
    expect(streakUnit(thrice)).toBe('mo')
  })

  it('rates each month against the goal, the open one by what is done', () => {
    expect(tally(thrice, '2022-05-01', today)).toEqual({ done: 9, due: 10 })
    expect(habitMonths([thrice], '2022-07', today)[0].tally).toEqual({ done: 3, due: 3 })
    expect(habitMonths([thrice], '2022-08', today)[0].tally).toEqual({ done: 1, due: 1 })
  })

  it('totals a week by its done days, with no goal of its own', () => {
    expect(weekTotal(thrice, weekOf('2022-07-25'))).toEqual({ kind: 'times', done: 1, goal: null })
  })

  it("trends the month reached by each week's last day, not the whole month", () => {
    const trend = weeklyTrend(thrice, today).slice(-8).map((week) => week.value)
    // Weeks from 27 June: 1 July; then 1, 15; 1, 15; 1, 15, 31; August's 2 for the last three.
    expect(trend).toEqual([33, 33, 67, 67, 100, 33, 33, 33])
  })
})

describe('a weekly amount', () => {
  // 150 min a week from Monday 25 July: met, missed, met, and this week open.
  const minutes = habit(
    { kind: 'amount_week' },
    {
      createdAt: new Date(2022, 6, 25, 9).toISOString(),
      unit: 'min',
      target: 150,
      log: { '2022-07-25': 60, '2022-07-31': 100, '2022-08-03': 100, '2022-08-08': 90, '2022-08-14': 60, '2022-08-15': 30 },
    },
  )

  it('counts any amount as a day done, the week by its total', () => {
    expect(isDone(minutes, today)).toBe(true)
    expect(periodProgress(minutes, '2022-08-08')).toMatchObject({ done: 150, goal: 150, met: true })
    expect(periodProgress(minutes, today)).toMatchObject({ done: 30, met: false })
    expect(isDue(minutes, today)).toBe(true)
  })

  it('counts weeks met for streaks and rates; the open week only once met', () => {
    expect(streaks(minutes, today)).toEqual({ current: 1, longest: 1 })
    expect(tally(minutes, '2022-07-25', today)).toEqual({ done: 2, due: 3 })
  })

  it('totals and trends the week against its weekly goal', () => {
    expect(weekTotal(minutes, weekOf('2022-08-08'))).toEqual({ kind: 'week_amount', total: 150, goal: 150 })
    expect(weeklyTrend(minutes, today).slice(-4).map((week) => week.value)).toEqual([160, 100, 150, 30])
  })

  it("shades its days by the most logged, as the weekly goal is no day's goal", () => {
    const heat = habitHeat(minutes, weekOf('2022-08-08'), '2022-08-14')
    expect(heat.filter((day) => day.value > 0).map((day) => day.level)).toEqual([4, 3])
  })
})

describe('Today and the sidebar', () => {
  it('counts a weekly goal as due until met, and done once logged today', () => {
    const open = habit({ kind: 'times_week', times: 1 })
    const loggedToday = habit({ kind: 'times_week', times: 1 }, { id: 'b', log: checked(today) })
    expect(todayOverview([open, loggedToday], today)).toMatchObject({ due: 2, done: 1 })
    const groups = groupForToday([open, loggedToday], today)
    expect(groups.due).toEqual([open])
    expect(groups.done).toEqual([loggedToday])
  })

  it('keeps weeks and months out of the day streaks and their badges', () => {
    const weekly = habit({ kind: 'times_week', times: 1 }, { log: checked('2022-07-04', '2022-07-11', '2022-07-18', '2022-07-25', '2022-08-01', '2022-08-08', '2022-08-15') })
    expect(streaks(weekly, today).current).toBe(7)
    expect(bestStreaks([weekly], today)).toEqual({ current: null, longest: null })
    expect(todayOverview([weekly], today).streaks).toEqual([])
    expect(badges([weekly], today).filter((badge) => badge.earnedOn).map((badge) => badge.id)).not.toContain('7-day-streak')
  })
})

describe('creating and editing a schedule', () => {
  const draft = (schedule: Schedule, overrides: Partial<HabitDraft> = {}): HabitDraft => ({
    name: 'Run',
    category: '',
    days: [1, 3],
    schedule,
    unit: '',
    target: null,
    ...overrides,
  })
  const now = new Date(2022, 7, 15, 9)

  it('stores a schedule with its own fields only, and no weekdays', () => {
    const made = createHabit(draft({ kind: 'times_week', times: 3, day: 4 } as Schedule), now, 'a')!
    expect(made.schedule).toEqual({ kind: 'times_week', times: 3 })
    expect(made.days).toEqual([])
    expect(createHabit(draft({ kind: 'every', every: 2, from: '2022-08-15' }), now, 'a')!.schedule).toEqual({ kind: 'every', every: 2, from: '2022-08-15' })
    expect(createHabit(draft({ kind: 'month_day', day: 31 }), now, 'a')!.schedule).toEqual({ kind: 'month_day', day: 31 })
    expect(createHabit(draft({ kind: 'amount_week' }, { unit: 'min', target: 150 }), now, 'a')!.schedule).toEqual({ kind: 'amount_week' })
  })

  it('stores every day and certain days as before schedules', () => {
    const made = createHabit(draft({ kind: 'days' }), now, 'a')!
    expect(made).not.toHaveProperty('schedule')
    expect(made.days).toEqual([1, 3])
  })

  it('falls back to every day for a schedule it cannot keep', () => {
    for (const schedule of [
      { kind: 'times_week', times: 7 },
      { kind: 'times_week', times: 1.5 },
      { kind: 'every', every: 1, from: '2022-08-15' },
      { kind: 'every', every: 366, from: '2022-08-15' },
      { kind: 'every', every: 2, from: '2022-02-30' },
      { kind: 'every', every: 2, from: '1999-12-31' },
      { kind: 'times_month', times: 32 },
      { kind: 'month_day', day: 0 },
      { kind: 'amount_week' },
      { kind: 'nightly' },
    ] as Schedule[]) {
      expect(createHabit(draft(schedule), now, 'a'), JSON.stringify(schedule)).not.toHaveProperty('schedule')
    }
    // A weekly amount needs a unit and a goal.
    expect(createHabit(draft({ kind: 'amount_week' }, { unit: 'min' }), now, 'a')).not.toHaveProperty('schedule')
  })

  it('drops the schedule when an edit goes back to certain days, keeping the log', () => {
    const weekly = habit({ kind: 'times_week', times: 2 }, { log: checked('2022-08-08') })
    const edited = applyDraft(weekly, draft({ kind: 'days' }))!
    expect(edited).not.toHaveProperty('schedule')
    expect(edited.days).toEqual([1, 3])
    expect(edited.log).toEqual(weekly.log)
  })

  it('describes each schedule', () => {
    expect(describeSchedule(habit({ kind: 'times_week', times: 1 }))).toBe('Once a week')
    expect(describeSchedule(habit({ kind: 'times_week', times: 3 }))).toBe('3 times a week')
    expect(describeSchedule(habit({ kind: 'times_month', times: 4 }))).toBe('4 times a month')
    expect(describeSchedule(habit({ kind: 'every', every: 2, from: today }))).toBe('Every 2 days')
    expect(describeSchedule(habit({ kind: 'amount_week' }, { unit: 'min', target: 150 }))).toBe('150 min a week')
    expect(describeSchedule(habit({ kind: 'month_day', day: 15 }))).toBe('Monthly on day 15')
    expect(describeSchedule(habit({ kind: 'days' }, { days: [1, 3, 5] }))).toBe('Mon, Wed, Fri')
  })
})

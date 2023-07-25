// Progress figures. Like streaks, they count the days a habit is due: a bonus
// check-in on a day off adds to the totals but not to a rate, and today counts
// against a rate only once it is done.
import { addDays, categoriesOf, daysBetween, isDone, isNumeric, isScheduled, progressOf, startOf, streaks, weekdayOf, weekOf, type Habit } from './habits'

export interface Tally {
  done: number
  due: number
}

/** A habit with its first day worked out once; `startOf` scans the whole log. */
export interface Started {
  habit: Habit
  start: string
}

export const withStarts = (habits: Habit[]): Started[] => habits.map((habit) => ({ habit, start: startOf(habit) }))

/** Adds one day of a habit to a tally: only due days count, and an open today does not. */
function count(into: Tally, { habit, start }: Started, day: string, today: string) {
  if (day < start || !isScheduled(habit, day)) return
  if (isDone(habit, day)) {
    into.done++
    into.due++
  } else if (day !== today) {
    into.due++
  }
}

/** Due days and done ones from `from` to `today`, counting only the habit's own history. */
export function tally(habit: Habit, from: string, today: string): Tally {
  const sum = { done: 0, due: 0 }
  const started = { habit, start: startOf(habit) }
  for (const day of daysBetween(from, today)) count(sum, started, day, today)
  return sum
}

/** One day across every habit. */
export function dayTally(habits: Started[], day: string, today: string): Tally {
  const sum = { done: 0, due: 0 }
  for (const started of habits) count(sum, started, day, today)
  return sum
}

export function sumTallies(tallies: Tally[]): Tally {
  return tallies.reduce((sum, item) => ({ done: sum.done + item.done, due: sum.due + item.due }), { done: 0, due: 0 })
}

/** Whole percent, or null with nothing due yet. */
export function percent({ done, due }: Tally): number | null {
  return due === 0 ? null : Math.round((done / due) * 100)
}

export interface HabitSummary {
  current: number
  longest: number
  /** Days with anything logged, bonus days included. */
  checkIns: number
  last30: Tally
  /** Check-ins per weekday, Sunday first. */
  byWeekday: number[]
  /** Numeric habits only: total, average per logged day and best day. */
  amounts: { total: number; average: number; best: number } | null
}

export function summarize(habit: Habit, today: string): HabitSummary {
  const byWeekday = [0, 0, 0, 0, 0, 0, 0]
  for (const day of Object.keys(habit.log)) byWeekday[weekdayOf(day)]++
  const values = Object.values(habit.log)
  const total = values.reduce((sum, value) => sum + value, 0)

  return {
    ...streaks(habit, today),
    checkIns: values.length,
    last30: tally(habit, addDays(today, -29), today),
    byWeekday,
    amounts:
      isNumeric(habit) && values.length > 0 ? { total, average: total / values.length, best: Math.max(...values) } : null,
  }
}

/** Due days a habit needs before its strength means anything. */
export const STRENGTH_MIN_DUE = 7

/** Each due day weighs this much less than the next one: a half-life of 14 due days. */
const STRENGTH_DECAY = 0.5 ** (1 / 14)

/**
 * How a habit has been going lately, 0 to 100: the average credit of its due days,
 * newer days weighing more. A done day earns 1; a numeric habit with a target earns
 * its share of the target short of it. Bonus days count for nothing, and an open
 * today is left out. Null below STRENGTH_MIN_DUE due days, where a ratio swings too much.
 */
export function strength(habit: Habit, today: string): number | null {
  const start = startOf(habit)
  let weight = 1
  let earned = 0
  let total = 0
  let due = 0
  for (const day of daysBetween(start, today).reverse()) {
    if (!isScheduled(habit, day)) continue
    const done = isDone(habit, day)
    if (day === today && !done) continue
    const partial = habit.target !== null && isNumeric(habit) ? Math.min(1, (habit.log[day] ?? 0) / habit.target) : 0
    earned += weight * (done ? 1 : partial)
    total += weight
    weight *= STRENGTH_DECAY
    due++
  }
  return due < STRENGTH_MIN_DUE ? null : Math.round((earned / total) * 100)
}

export type DayState = 'done' | 'missed' | 'open' | 'off' | 'later'

/** How a day reads in the week view and the 30-day strip. */
export function dayState(habit: Habit, day: string, today: string): DayState {
  if (day > today) return 'later'
  if (isDone(habit, day)) return 'done'
  if (!isScheduled(habit, day) || day < startOf(habit)) return 'off'
  return day === today ? 'open' : 'missed'
}

export const DAY_STATE_LABELS: Record<DayState, string> = {
  done: 'done',
  missed: 'missed',
  open: 'not yet',
  off: 'not due',
  later: 'upcoming',
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4

export interface HeatDay {
  day: string
  tally: Tally
  /** 0 (none done) to 4 (all done); null with nothing due, or for a later day. */
  level: HeatLevel | null
}

/** One day across every habit, shaded: nothing due for a later day. */
export function heatDay(started: Started[], day: string, today: string): HeatDay {
  const dayTotal = day > today ? { done: 0, due: 0 } : dayTally(started, day, today)
  const share = dayTotal.due === 0 ? null : dayTotal.done / dayTotal.due
  return { day, tally: dayTotal, level: share === null ? null : (Math.ceil(share * 4) as HeatLevel) }
}

/** Whole weeks, Monday to Sunday, ending with this one: twelve in Stats, fifteen in the sidebar. */
export function heatmap(habits: Habit[], today: string, weeks = 12): HeatDay[] {
  const first = weekOf(addDays(today, -7 * (weeks - 1)))[0]
  const started = withStarts(habits)
  return daysBetween(first, addDays(first, 7 * weeks - 1)).map((day) => heatDay(started, day, today))
}

/** The heatmap's weeks, for its table: done of due, and days with every habit done. */
export function heatWeeks(days: HeatDay[]): { start: string; tally: Tally; full: number }[] {
  const weeks = []
  for (let i = 0; i < days.length; i += 7) {
    const week = days.slice(i, i + 7)
    weeks.push({ start: week[0].day, tally: sumTallies(week.map((item) => item.tally)), full: week.filter((item) => item.level === 4).length })
  }
  return weeks
}

export interface HabitHeatDay extends HeatDay {
  /** What the log holds that day; 0 when nothing. */
  value: number
}

/**
 * An amount's step. With a goal: under half is 1, short of it 2, at it 3, half again
 * over it 4. Without one, its share of `largest` (the most logged in the shown days)
 * in four steps, any amount at least 1.
 */
export function amountLevel(value: number, target: number | null, largest: number): HeatLevel {
  if (value <= 0) return 0
  if (target === null) return Math.min(4, Math.max(1, Math.ceil((value / largest) * 4))) as HeatLevel
  const share = value / target
  return share < 0.5 ? 1 : share < 1 ? 2 : share < 1.5 ? 3 : 4
}

/**
 * One habit over the given days, shaded: a yes/no day done is 4 and a missed one 0; an amount
 * is shaded by amountLevel. Later days, days before the start, an open today and days not
 * due with nothing logged are blank (null). A bonus log on a day off is shaded like any other.
 */
export function habitHeat(habit: Habit, days: string[], today: string): HabitHeatDay[] {
  const started = [{ habit, start: startOf(habit) }]
  const largest = Math.max(0, ...days.filter((day) => day <= today).map((day) => habit.log[day] ?? 0))
  return days.map((day) => {
    const value = day > today ? 0 : (habit.log[day] ?? 0)
    const dayTotal = day > today ? { done: 0, due: 0 } : dayTally(started, day, today)
    let level: HeatLevel | null = null
    if (value > 0) level = isNumeric(habit) ? amountLevel(value, habit.target, largest) : 4
    else if (dayTotal.due > 0) level = 0
    return { day, tally: dayTotal, level, value }
  })
}

/** Every day of a calendar year, 1 January first: 365 days, or 366 in a leap year. */
export function yearDays(year: number): string[] {
  return daysBetween(`${year}-01-01`, `${year}-12-31`)
}

/** The year as Monday-first week columns; null pads the days of the years either side. */
export function yearWeeks(year: number): (string | null)[][] {
  const days = yearDays(year)
  const cells = [...Array<null>((weekdayOf(days[0]) + 6) % 7).fill(null), ...days]
  while (cells.length % 7 !== 0) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

/** Every habit on each day of a year, shaded as the heatmap shades a day. */
export function yearHeat(habits: Habit[], year: number, today: string): HeatDay[] {
  const started = withStarts(habits)
  return yearDays(year).map((day) => heatDay(started, day, today))
}

/** The earliest year Earlier reaches: the oldest habit's start year, or this one. */
export function firstYear(habits: Habit[], today: string): number {
  return Number(habits.reduce((first, habit) => {
    const start = startOf(habit)
    return start < first ? start : first
  }, today).slice(0, 4))
}

/** A heatmap's days by month, for its table: done of due, and days at the top step. */
export function heatMonths(days: HeatDay[]): { month: string; tally: Tally; full: number }[] {
  const months: { month: string; tally: Tally; full: number }[] = []
  for (const item of days) {
    const month = item.day.slice(0, 7)
    let last = months.at(-1)
    if (last?.month !== month) months.push((last = { month, tally: { done: 0, due: 0 }, full: 0 }))
    last.tally = sumTallies([last.tally, item.tally])
    if (item.level === 4) last.full++
  }
  return months
}

/** Weeks in a habit's trend, this one last. */
export const TREND_WEEKS = 16

export interface TrendWeek {
  /** The week's Monday. */
  start: string
  /**
   * An amount's average a day, over the week's due or logged days from the habit's start to
   * today (an open today left out), so it reads against the goal a due day has; a yes/no
   * habit's percent of due days done. Null with no such days.
   */
  value: number | null
}

/** A habit week by week, Monday first, ending with this week. */
export function weeklyTrend(habit: Habit, today: string, weeks = TREND_WEEKS): TrendWeek[] {
  const start = startOf(habit)
  const first = weekOf(addDays(today, -7 * (weeks - 1)))[0]
  return Array.from({ length: weeks }, (_, index) => {
    const monday = addDays(first, 7 * index)
    const days = daysBetween(monday, addDays(monday, 6)).filter((day) => day >= start && day <= today)
    if (!isNumeric(habit)) return { start: monday, value: percent(sumTallies(days.map((day) => dayTally([{ habit, start }], day, today)))) }
    const logged = (day: string) => (habit.log[day] ?? 0) > 0
    const counted = days.filter((day) => (day === today ? logged(day) : isScheduled(habit, day) || logged(day)))
    const total = counted.reduce((sum, day) => sum + (habit.log[day] ?? 0), 0)
    return { start: monday, value: counted.length === 0 ? null : Math.round((total / counted.length) * 100) / 100 }
  })
}

export function categoryTallies(habits: Habit[], from: string, today: string): { category: string; tally: Tally }[] {
  return categoriesOf(habits).map((category) => ({
    category,
    tally: sumTallies(habits.filter((habit) => habit.category === category).map((habit) => tally(habit, from, today))),
  }))
}

/** The habit with the longest current, and the longest ever, streak; null without habits. */
export function bestStreaks(habits: Habit[], today: string) {
  let current: { habit: Habit; days: number } | null = null
  let longest: { habit: Habit; days: number } | null = null
  for (const habit of habits) {
    const runs = streaks(habit, today)
    if (!current || runs.current > current.days) current = { habit, days: runs.current }
    if (!longest || runs.longest > longest.days) longest = { habit, days: runs.longest }
  }
  return { current, longest }
}

/** Check-ins (any logged day, bonus days included) from `from` to `today`. */
export function checkInsSince(habits: Habit[], from: string, today: string): number {
  return habits.reduce((sum, habit) => sum + Object.keys(habit.log).filter((day) => day >= from && day <= today).length, 0)
}

export interface TodayOverview {
  /** Habits due today, how many of them are done, and how many have an amount short of their target. */
  due: number
  done: number
  partial: number
  /** Up to three habits with a current streak, longest first. */
  streaks: { habit: Habit; days: number }[]
}

/** The figures at the top of the sidebar, all read from the log. */
export function todayOverview(habits: Habit[], today: string): TodayOverview {
  const due = habits.filter((habit) => isScheduled(habit, today))
  const longest = habits
    .map((habit) => ({ habit, days: streaks(habit, today).current }))
    .filter((item) => item.days > 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, 3)
  return {
    due: due.length,
    done: due.filter((habit) => progressOf(habit, today) === 'done').length,
    partial: due.filter((habit) => progressOf(habit, today) === 'partial').length,
    streaks: longest,
  }
}

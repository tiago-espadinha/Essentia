// The Week editor's figures. Rates follow stats.ts: only due days from a habit's
// start count, and today counts against a rate only once it is done. A logged day
// off still shows its value and adds to an amount's total, but never to a rate.

import {
  addDays,
  countsOn,
  daysBetween,
  isDone,
  isNumeric,
  isScheduled,
  periodOf,
  progressOf,
  scheduleOf,
  startOf,
  weekOf,
  type Habit,
  type Progress,
} from './habits'
import { dayTally, percent, sumTallies, withStarts, type Tally } from './stats'

/** Weeks in the strip above the editor, this one last. */
const STRIP_WEEKS = 10

export interface WeekCell {
  day: string
  /** A later day cannot be edited. */
  later: boolean
  /**
   * Not due: an unscheduled day, or a day before the habit started. It can still be logged.
   * Every day of a weekly or monthly goal counts toward it, so none is off.
   */
  off: boolean
  progress: Progress
}

export function weekCell(habit: Habit, day: string, today: string, start = startOf(habit)): WeekCell {
  const off = (periodOf(habit) === 'day' && !isScheduled(habit, day)) || day < start
  return { day, later: day > today, off, progress: progressOf(habit, day) }
}

export type WeekTotal =
  | { kind: 'amount'; total: number; target: number | null }
  /** A weekly amount: the week's total against its goal. */
  | { kind: 'week_amount'; total: number; goal: number }
  /** Done days of a times-a-week goal ("2 of 3 this week"); a monthly goal has none in a week. */
  | { kind: 'times'; done: number; goal: number | null }
  /** Done of due; `everyDay` habits read "5/7 days done", chosen weekdays "3 of 3 this week". */
  | { kind: 'days'; done: number; due: number; everyDay: boolean }

/** One habit across a week, later days included in what is due and days before its start left out. */
export function weekTotal(habit: Habit, days: string[], start = startOf(habit)): WeekTotal {
  const schedule = scheduleOf(habit)
  if (schedule.kind === 'times_week' || schedule.kind === 'times_month') {
    const done = days.filter((day) => day >= start && isDone(habit, day)).length
    return { kind: 'times', done, goal: schedule.kind === 'times_week' ? schedule.times : null }
  }
  if (isNumeric(habit)) {
    const total = Math.round(days.reduce((sum, day) => sum + (habit.log[day] ?? 0), 0) * 100) / 100
    if (schedule.kind === 'amount_week') return { kind: 'week_amount', total, goal: habit.target ?? 0 }
    return { kind: 'amount', total, target: habit.target }
  }
  const due = days.filter((day) => day >= start && isScheduled(habit, day))
  return { kind: 'days', done: due.filter((day) => progressOf(habit, day) === 'done').length, due: due.length, everyDay: habit.days.length === 0 }
}

/**
 * Habits done of those due, per day of the week; today counts the ones still open,
 * so it reads "2/5" while the day is going. Null for a later day or one with nothing due.
 */
export function dailyDone(habits: Habit[], days: string[], today: string): (Tally | null)[] {
  const started = withStarts(habits)
  return days.map((day) => {
    if (day > today) return null
    const sum = dayTally(started, day, today)
    if (day === today) sum.due = started.filter(({ habit, start }) => day >= start && countsOn(habit, day)).length
    return sum.due === 0 ? null : sum
  })
}

/** Done of due across the days of a week up to today, as Stats counts them. */
export function weekTally(habits: Habit[], monday: string, today: string): Tally {
  const started = withStarts(habits)
  return sumTallies(daysBetween(monday, addDays(monday, 6)).filter((day) => day <= today).map((day) => dayTally(started, day, today)))
}

/** Whole percent for a week, or null with nothing due in it yet. */
export const weekPercent = (habits: Habit[], monday: string, today: string) => percent(weekTally(habits, monday, today))

/** Mondays of the strip, oldest first, ending with this week. */
export function stripWeeks(today: string): string[] {
  const monday = weekOf(today)[0]
  return Array.from({ length: STRIP_WEEKS }, (_, i) => addDays(monday, -7 * (STRIP_WEEKS - 1 - i)))
}

/** The earliest Monday Earlier reaches: the oldest habit's first week, or the strip's first, whichever is older. */
export function firstWeek(habits: Habit[], today: string): string {
  const strip = stripWeeks(today)[0]
  return habits.reduce((first, habit) => {
    const monday = weekOf(startOf(habit))[0]
    return monday < first ? monday : first
  }, strip)
}

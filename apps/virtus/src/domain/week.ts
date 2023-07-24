// The Week editor's figures. Rates follow stats.ts: only due days from a habit's
// start count, and today counts against a rate only once it is done. A logged day
// off still shows its value and adds to an amount's total, but never to a rate.

import { addDays, daysBetween, isNumeric, isScheduled, progressOf, startOf, weekOf, type Habit, type Progress } from './habits'
import { dayTally, percent, sumTallies, withStarts, type Tally } from './stats'

/** Weeks in the strip above the editor, this one last. */
const STRIP_WEEKS = 10

export interface WeekCell {
  day: string
  /** A later day cannot be edited. */
  later: boolean
  /** Not due: an unscheduled weekday, or a day before the habit started. It can still be logged. */
  off: boolean
  progress: Progress
}

export function weekCell(habit: Habit, day: string, today: string, start = startOf(habit)): WeekCell {
  return { day, later: day > today, off: !isScheduled(habit, day) || day < start, progress: progressOf(habit, day) }
}

export type WeekTotal =
  | { kind: 'amount'; total: number; target: number | null }
  /** Done of due; `everyDay` habits read "5/7 days done", chosen weekdays "3 of 3 this week". */
  | { kind: 'days'; done: number; due: number; everyDay: boolean }

/** One habit across a week, later days included in what is due and days before its start left out. */
export function weekTotal(habit: Habit, days: string[], start = startOf(habit)): WeekTotal {
  if (isNumeric(habit)) {
    const total = days.reduce((sum, day) => sum + (habit.log[day] ?? 0), 0)
    return { kind: 'amount', total: Math.round(total * 100) / 100, target: habit.target }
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
    if (day === today) sum.due = started.filter(({ habit, start }) => day >= start && isScheduled(habit, day)).length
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

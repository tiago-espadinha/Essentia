// The Month tab's figures. A day's shade is the heatmap's, from stats.ts, so the
// calendar, the sidebar and Stats always agree on a day.

import { addDays, categoriesOf, daysBetween, isDone, isScheduled, startOf, weekdayOf, type Habit } from './habits'
import { dayState, dayTally, heatDay, sumTallies, withStarts, type DayState, type HeatDay, type Tally } from './stats'

/** Category dots a calendar day shows at most. */
export const MAX_DOTS = 3

/** "2022-08" for any day in August 2022. */
export const monthOf = (day: string) => day.slice(0, 7)

export function addMonths(month: string, amount: number): string {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + number - 1 + amount
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** Every day of a month, the 1st first. */
export function monthDays(month: string): string[] {
  return daysBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))
}

/** The month as calendar rows, Monday first; null pads the days of the months either side. */
export function monthWeeks(month: string): (string | null)[][] {
  const days = monthDays(month)
  const cells = [...Array<null>((weekdayOf(days[0]) + 6) % 7).fill(null), ...days]
  while (cells.length % 7 !== 0) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

export interface MonthDay extends HeatDay {
  /** Categories with a habit done that day, at most MAX_DOTS, in the sidebar's order. */
  categories: string[]
  /** Habits due today and not done yet; Stats leaves them out of today's tally, so only today has any. */
  open: number
}

/** Each day of the month, shaded as the heatmap shades it, with its category dots. */
export function monthHeat(habits: Habit[], month: string, today: string): MonthDay[] {
  const started = withStarts(habits)
  const categories = categoriesOf(habits)
  return monthDays(month).map((day) => {
    const done = new Set(day > today ? [] : habits.filter((habit) => isDone(habit, day)).map((habit) => habit.category))
    const open = day === today ? started.filter(({ habit, start }) => day >= start && isScheduled(habit, day) && !isDone(habit, day)).length : 0
    return { ...heatDay(started, day, today), categories: categories.filter((category) => done.has(category)).slice(0, MAX_DOTS), open }
  })
}

export interface HabitMonth {
  habit: Habit
  /** One per day of the month. */
  states: DayState[]
  /** Due days done up to today, as Stats counts them. */
  tally: Tally
}

/** The habit-by-day strip under the calendar. */
export function habitMonths(habits: Habit[], month: string, today: string): HabitMonth[] {
  const days = monthDays(month)
  return habits.map((habit) => {
    const started = [{ habit, start: startOf(habit) }]
    return {
      habit,
      states: days.map((day) => dayState(habit, day, today)),
      tally: sumTallies(days.filter((day) => day <= today).map((day) => dayTally(started, day, today))),
    }
  })
}

/** The earliest month Earlier reaches: the oldest habit's first month, or this one. */
export function firstMonth(habits: Habit[], today: string): string {
  return habits.reduce((first, habit) => {
    const month = monthOf(startOf(habit))
    return month < first ? month : first
  }, monthOf(today))
}

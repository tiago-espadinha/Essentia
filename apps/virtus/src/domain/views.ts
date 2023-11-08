import { groupForToday, type Habit } from './habits'

export type View = 'today' | 'week' | 'month' | 'year' | 'stats'

export const VIEW_LABELS: Record<View, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
  stats: 'Stats',
}

/** The period views' arrows, which ← and → press. */
export const EARLIER_ID = 'period-earlier'
export const LATER_ID = 'period-later'

/** One short line beside each view's name in the phone view menu. */
export const VIEW_HINTS: Record<View, string> = {
  today: 'Tick off today',
  week: 'Edit the last 7 days',
  month: 'The month as a calendar',
  year: 'A year of squares',
  stats: 'Streaks and totals',
}

export interface ListSection {
  id: string
  title: string
  habits: Habit[]
}

/** Today's titled lists: due, done, and not due today. */
export function sectionsFor(habits: Habit[], today: string): ListSection[] {
  const groups = groupForToday(habits, today)
  return [
    { id: 'section-due', title: 'To do', habits: groups.due },
    { id: 'section-done', title: 'Done', habits: groups.done },
    { id: 'section-not-due', title: 'Not due today', habits: groups.notDue },
  ]
}

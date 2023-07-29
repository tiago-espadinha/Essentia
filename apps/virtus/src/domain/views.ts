import { groupForToday, type Habit } from './habits'

export type View = 'today' | 'week' | 'month' | 'year' | 'stats'

export const VIEW_LABELS: Record<View, string> = {
  today: 'Today',
  week: 'Week',
  month: 'Month',
  year: 'Year',
  stats: 'Stats',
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

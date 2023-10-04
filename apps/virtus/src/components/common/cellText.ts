import { formatDate } from '@essentia/ui'
import { t } from '../../locale'
import { isNumeric, type Habit } from '../../domain/habits'
import type { WeekCell } from '../../domain/week'

// What Week's cells say and how they are drawn, shared by every view that edits a day.

export const longDay = (day: string) => formatDate(new Date(`${day}T12:00:00`), { weekday: 'long', day: 'numeric', month: 'long' })

/** Too long for a phone's Week column in handwriting, so the styles set it smaller there. */
export const isLong = (text: string | null) => text !== null && text.length >= 4

export function cellLabel(habit: Habit, cell: WeekCell) {
  const parts = [t('{name}, {day}', { name: habit.name, day: longDay(cell.day) })]
  if (isNumeric(habit)) parts.push(`(${habit.unit})`)
  if (cell.later) parts.push(t('upcoming'))
  else if (cell.off) parts.push(t('not scheduled'))
  return parts.join(' ')
}

export function stateClass(cell: WeekCell) {
  return ['week-cell', `week-cell--${cell.later ? 'later' : cell.progress}`, cell.off && 'week-cell--off'].filter(Boolean).join(' ')
}

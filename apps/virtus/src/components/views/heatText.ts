import { formatDate } from '@essentia/ui'
import { createElement } from 'react'
import { t } from '../../locale'
import { formatHabitAmount, type Habit } from '../../domain/habits'
import { UnitLine } from '../common/UnitText'
import type { heatMonths, HabitHeatDay } from '../../domain/stats'

export type MonthRow = ReturnType<typeof heatMonths>[number]

export const monthName = (month: string, style: 'short' | 'long') => formatDate(new Date(`${month}-01T12:00:00`), { month: style })

/** An amount's total in each month of the given days. */
export function amountExtra(habit: Habit, days: HabitHeatDay[]) {
  const totals = new Map<string, number>()
  for (const { day, value } of days) totals.set(day.slice(0, 7), (totals.get(day.slice(0, 7)) ?? 0) + value)
  return { label: t('Total'), cell: ({ month }: MonthRow) => createElement(UnitLine, { figure: formatHabitAmount(totals.get(month) ?? 0), unit: habit.unit }) }
}

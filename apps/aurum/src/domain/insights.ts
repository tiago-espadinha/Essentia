// What the transactions add up to: week by week or month by month, and where the money went.
import { monthOf, totals, type Totals, type Transaction } from './transactions'

/** The ranges Insights counts, each cut into weeks or months, newest last. */
export const INTERVALS = {
  weeks: { unit: 'week', count: 12 },
  months: { unit: 'month', count: 6 },
  year: { unit: 'month', count: 12 },
} as const

export type Interval = keyof typeof INTERVALS

export interface PeriodTotals extends Totals {
  /** A week's Monday as YYYY-MM-DD, or a month as YYYY-MM. */
  period: string
}

/** 'YYYY-MM' moved by whole months: ('2022-01', -1) -> '2021-12'. */
export function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number)
  const index = year * 12 + (number - 1) + count
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** 'YYYY-MM-DD' moved by whole days, counted in UTC so no clock change shifts it. */
export function addDays(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, date + count)).toISOString().slice(0, 10)
}

/** The Monday of a day's week: '2023-04-30' (a Sunday) -> '2023-04-24'. */
export function weekOf(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  const sinceMonday = (new Date(Date.UTC(year, month - 1, date)).getUTCDay() + 6) % 7
  return addDays(day, -sinceMonday)
}

/**
 * Income, expenses and balance for each week or month of an interval, oldest
 * first, ending with the one that holds `today`. A transaction counts in the
 * bucket of its stored calendar day; a bucket with nothing in it counts as zero.
 */
export function periodTotals(transactions: Transaction[], interval: Interval, today: string): PeriodTotals[] {
  const { unit, count } = INTERVALS[interval]
  const bucketOf = unit === 'week' ? weekOf : monthOf
  const last = bucketOf(today)
  const periods = Array.from({ length: count }, (_, index) =>
    unit === 'week' ? addDays(last, 7 * (index - count + 1)) : addMonths(last, index - count + 1),
  )
  const inPeriod = new Map<string, Transaction[]>(periods.map((period) => [period, []]))
  for (const t of transactions) inPeriod.get(bucketOf(t.date))?.push(t)
  return periods.map((period) => ({ period, ...totals(inPeriod.get(period)!) }))
}

/**
 * The transactions a range counts: those in the weeks or months that
 * `periodTotals` gives it, so its totals and the chart add up to the same cents.
 */
export function inRange(transactions: Transaction[], interval: Interval, today: string): Transaction[] {
  const bucketOf = INTERVALS[interval].unit === 'week' ? weekOf : monthOf
  const periods = new Set(periodTotals([], interval, today).map(({ period }) => period))
  return transactions.filter((t) => periods.has(bucketOf(t.date)))
}

/** The week or month with the most going out, the latest of equals; null when nothing went out. */
export function biggestOut(periods: PeriodTotals[]): PeriodTotals | null {
  const biggest = periods.reduce<PeriodTotals | null>(
    (best, period) => (best === null || period.expenses >= best.expenses ? period : best),
    null,
  )
  return biggest !== null && biggest.expenses > 0 ? biggest : null
}

export interface CategorySpend {
  category: string
  /** Cents. */
  amount: number
}

/** The expenses among `transactions` by category, largest first. */
export function spendingByCategory(transactions: Transaction[]): CategorySpend[] {
  const sums = new Map<string, number>()
  for (const t of transactions) {
    if (t.type !== 'expense') continue
    sums.set(t.category, (sums.get(t.category) ?? 0) + t.amount)
  }
  return [...sums]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category))
}

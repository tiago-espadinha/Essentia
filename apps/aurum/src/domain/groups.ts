// The month's list by when things happened: the current month names the days and weeks around
// today, any other month is cut into its weeks.
import { addDays, weekOf } from './insights'
import { dayKey, monthOf, totals, type Totals, type Transaction } from './transactions'

export type GroupKind = 'later' | 'today' | 'yesterday' | 'thisWeek' | 'lastWeek' | 'earlier' | 'week'

export interface TransactionGroup extends Totals {
  kind: GroupKind
  /** Tells one group from another: the kind, and for a week its first day. */
  key: string
  /** A week's first and last day, clipped to the month. */
  from?: string
  to?: string
  items: Transaction[]
}

function kindOf(day: string, today: string): GroupKind {
  if (monthOf(day) > monthOf(today)) return 'later'
  if (monthOf(day) < monthOf(today)) return 'week'
  if (day > today) return 'later'
  if (day === today) return 'today'
  if (day === addDays(today, -1)) return 'yesterday'
  const monday = weekOf(today)
  if (day >= monday) return 'thisWeek'
  return day >= addDays(monday, -7) ? 'lastWeek' : 'earlier'
}

function weekSpan(day: string): { from: string; to: string } {
  const monday = weekOf(day)
  const sunday = addDays(monday, 6)
  const [year, month] = day.split('-').map(Number)
  const first = `${monthOf(day)}-01`
  const last = dayKey(new Date(year, month, 0))
  return { from: monday < first ? first : monday, to: sunday > last ? last : sunday }
}

/** One month's transactions, newest first, in the groups that have any: each entry in exactly one. */
export function groupByDay(transactions: Transaction[], today: string): TransactionGroup[] {
  const groups = new Map<string, Pick<TransactionGroup, 'kind' | 'key' | 'from' | 'to' | 'items'>>()
  for (const item of transactions) {
    const kind = kindOf(item.date, today)
    const week = kind === 'week' ? weekSpan(item.date) : undefined
    const key = week ? `week-${week.from}` : kind
    const group = groups.get(key)
    if (group) group.items.push(item)
    else groups.set(key, { kind, key, ...week, items: [item] })
  }
  return [...groups.values()].map((group) => ({ ...group, ...totals(group.items) }))
}

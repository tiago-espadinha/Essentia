// One month at a time: what is left of its income, the months it can move between,
// what recent ones spent, and how it stands against the plan.
import { formatDate } from '@essentia/ui'
import { budgetStatus, type Budget } from './budgets'
import { addMonths } from './insights'
import { monthOf, totals, type Totals, type Transaction, type TransactionFields } from './transactions'

export interface MonthOverview extends Totals {
  /** Of the month's income, what is left once its expenses are out, 0 to 1; null with no income. */
  share: number | null
}

export function monthOverview(transactions: Transaction[], month: string): MonthOverview {
  const sums = totals(transactions.filter((t) => monthOf(t.date) === month))
  return { ...sums, share: sums.income > 0 ? Math.max(0, sums.balance) / sums.income : null }
}

/** The months the arrows reach: from the earliest one with a transaction to the current one, or a later one that has one. */
export function monthRange(transactions: Pick<Transaction, 'date'>[], today: string): { first: string; last: string } {
  const now = monthOf(today)
  const first = transactions.reduce((earliest, t) => (monthOf(t.date) < earliest ? monthOf(t.date) : earliest), now)
  const last = transactions.reduce((latest, t) => (monthOf(t.date) > latest ? monthOf(t.date) : latest), now)
  return { first, last }
}

/** Expenses in the ten months ending with today's, oldest first. */
export function stripMonths(transactions: Transaction[], today: string): { month: string; expenses: number }[] {
  const months = Array.from({ length: 10 }, (_, index) => addMonths(monthOf(today), index - 9))
  const sums = new Map(months.map((m) => [m, 0]))
  for (const t of transactions) {
    const m = monthOf(t.date)
    if (t.type === 'expense' && sums.has(m)) sums.set(m, sums.get(m)! + t.amount)
  }
  return months.map((m) => ({ month: m, expenses: sums.get(m)! }))
}

export interface PlanSummary {
  /** The month's budgets added up, in cents. */
  planned: number
  /** Everything the month spent, budgeted or not. */
  spent: number
  /** Planned less spent; negative when the month went over. */
  difference: number
  /** Spent in categories that have no budget. */
  unbudgeted: number
  /** The categories the month took past their budget, by name. */
  over: string[]
}

export function planSummary(budgets: Budget[], transactions: Transaction[], month: string): PlanSummary {
  const planned = budgets.reduce((sum, budget) => sum + budget.amount, 0)
  const { expenses: spent } = monthOverview(transactions, month)
  const statuses = budgetStatus(budgets, transactions, month)
  const unbudgeted = spent - statuses.reduce((sum, status) => sum + status.spent, 0)
  const over = statuses.filter((status) => status.left < 0).map((status) => status.category)
  return { planned, spent, difference: planned - spent, unbudgeted, over }
}

/**
 * How far over its category's budget an expense would take its month, in cents; null
 * when it would stay within it or the category has none. `replacing` is the
 * transaction being edited, whose old amount no longer counts.
 */
export function overPlanBy(budgets: Budget[], transactions: Transaction[], draft: TransactionFields, replacing?: string): number | null {
  if (draft.type !== 'expense' || !budgets.some((budget) => budget.category === draft.category)) return null
  const others = transactions.filter((t) => t.id !== replacing)
  const status = budgetStatus(budgets, others, monthOf(draft.date)).find((s) => s.category === draft.category)!
  const left = status.left - draft.amount
  return left < 0 ? -left : null
}

/** 'November', or 'November 2022' for a month outside the current year. */
export function monthName(month: string, today: string): string {
  const [year, number] = month.split('-').map(Number)
  const sameYear = month.slice(0, 4) === today.slice(0, 4)
  return formatDate(new Date(year, number - 1, 1), sameYear ? { month: 'long' } : { month: 'long', year: 'numeric' })
}

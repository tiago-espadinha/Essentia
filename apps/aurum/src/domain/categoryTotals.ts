// What each category came to, and the colour its dot takes.
import { claimTones, toneKey } from '@essentia/ui'
import type { Transaction } from './transactions'

export interface CategoryTotal {
  category: string
  /** Cents. */
  income: number
  /** Cents. */
  expenses: number
}

/** Each category's money in and out: those that spent first, largest first, then those that only took in. */
export function categoryTotals(transactions: Transaction[]): CategoryTotal[] {
  const sums = new Map<string, CategoryTotal>()
  for (const t of transactions) {
    let total = sums.get(t.category)
    if (!total) sums.set(t.category, (total = { category: t.category, income: 0, expenses: 0 }))
    if (t.type === 'income') total.income += t.amount
    else total.expenses += t.amount
  }
  return [...sums.values()].sort((a, b) => b.expenses - a.expenses || b.income - a.income || a.category.localeCompare(b.category))
}

// Code-point order, so every locale assigns the same colours.
const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/**
 * A marker colour per category, claimed in the order each was first used, so up
 * to six never share one. A category keeps the colour it had in `previous`; of
 * two that shared one there, the older keeps it and the other claims again.
 */
export function categoryTones(
  transactions: Pick<Transaction, 'category' | 'createdAt'>[],
  previous: ReadonlyMap<string, number> = new Map(),
): Map<string, number> {
  const oldestFirst = transactions.toSorted((a, b) => byKey(a.createdAt, b.createdAt) || byKey(a.category, b.category))
  const order = [...new Set(oldestFirst.map((t) => toneKey(t.category)))]
  const kept = new Map<string, number>()
  const taken = new Set<number>()
  for (const key of order) {
    const tone = previous.get(key)
    if (tone === undefined || taken.has(tone)) continue
    kept.set(key, tone)
    taken.add(tone)
  }
  const claimed = claimTones(order, kept)
  return new Map(order.map((key) => [key, claimed(key)]))
}

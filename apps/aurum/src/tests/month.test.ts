import { describe, expect, it } from 'vitest'
import { newBudget } from '../domain/budgets'
import { clampMonth, monthOverview, monthRange, overPlanBy, planSummary, sixMonths } from '../domain/month'
import { createTransaction, type Transaction, type TransactionFields } from '../domain/transactions'

const tx = (fields: Partial<TransactionFields>): Transaction =>
  createTransaction({ description: 'item', amount: 100, type: 'expense', category: 'other', date: '2022-11-03', ...fields })

describe('monthOverview', () => {
  const list = [
    tx({ amount: 290000, type: 'income', category: 'salary', date: '2022-11-25' }),
    tx({ amount: 78000, category: 'home', date: '2022-11-01' }),
    tx({ amount: 88000, category: 'food', date: '2022-11-28' }),
    tx({ amount: 50000, date: '2022-10-31' }),
    tx({ amount: 20000, type: 'income', date: '2022-12-01' }),
  ]

  it('counts only the month: left is income less expenses, the share what is left of income', () => {
    expect(monthOverview(list, '2022-11')).toEqual({ income: 290000, expenses: 166000, balance: 124000, share: 124000 / 290000 })
  })

  it('has no share without income, and a negative month keeps its balance with an empty share', () => {
    expect(monthOverview(list, '2022-10')).toEqual({ income: 0, expenses: 50000, balance: -50000, share: null })
    const over = [...list, tx({ amount: 30000, date: '2022-12-02' })]
    expect(monthOverview(over, '2022-12')).toEqual({ income: 20000, expenses: 30000, balance: -10000, share: 0 })
  })

  it('reads an empty month as zero, with no share', () => {
    expect(monthOverview(list, '2021-01')).toEqual({ income: 0, expenses: 0, balance: 0, share: null })
  })
})

describe('monthRange and clampMonth', () => {
  it('runs from the earliest month with a transaction to the current month', () => {
    const list = [tx({ date: '2022-08-14' }), tx({ date: '2021-12-31' }), tx({ date: '2022-11-01' })]
    expect(monthRange(list, '2022-11-08')).toEqual({ first: '2021-12', last: '2022-11' })
  })

  it('is just the current month with nothing recorded, and reaches a future month that has a transaction', () => {
    expect(monthRange([], '2022-11-08')).toEqual({ first: '2022-11', last: '2022-11' })
    expect(monthRange([tx({ date: '2023-02-01' })], '2022-11-08')).toEqual({ first: '2022-11', last: '2023-02' })
  })

  it('keeps a month inside the range', () => {
    const range = { first: '2022-03', last: '2022-11' }
    expect(clampMonth('2022-01', range)).toBe('2022-03')
    expect(clampMonth('2023-01', range)).toBe('2022-11')
    expect(clampMonth('2022-07', range)).toBe('2022-07')
  })
})

describe('sixMonths', () => {
  it('sums expenses for the six months ending with the chosen one, across a year end', () => {
    const list = [
      tx({ amount: 500, date: '2023-02-10' }),
      tx({ amount: 700, date: '2022-09-30' }),
      tx({ amount: 900, date: '2022-08-31' }),
      tx({ amount: 9999, type: 'income', date: '2023-02-01' }),
      tx({ amount: 300, date: '2023-03-01' }),
    ]
    expect(sixMonths(list, '2023-02')).toEqual([
      { month: '2022-09', expenses: 700 },
      { month: '2022-10', expenses: 0 },
      { month: '2022-11', expenses: 0 },
      { month: '2022-12', expenses: 0 },
      { month: '2023-01', expenses: 0 },
      { month: '2023-02', expenses: 500 },
    ])
  })
})

describe('planSummary', () => {
  const budgets = [newBudget('home', 90000), newBudget('food', 35000), newBudget('eating out', 15000)]
  const list = [
    tx({ amount: 86000, category: 'home' }),
    tx({ amount: 31000, category: 'food' }),
    tx({ amount: 18000, category: 'eating out' }),
    tx({ amount: 9000, category: 'transport' }),
    tx({ amount: 290000, type: 'income' }),
    tx({ amount: 99000, category: 'home', date: '2022-10-03' }),
  ]

  it('sets the budgets against everything the month spent and counts the categories over', () => {
    expect(planSummary(budgets, list, '2022-11')).toEqual({ planned: 140000, spent: 144000, difference: -4000, over: 1 })
    expect(planSummary(budgets, list, '2022-10')).toEqual({ planned: 140000, spent: 99000, difference: 41000, over: 1 })
  })

  it('plans nothing without budgets', () => {
    expect(planSummary([], list, '2022-11')).toEqual({ planned: 0, spent: 144000, difference: -144000, over: 0 })
  })
})

describe('overPlanBy', () => {
  const budgets = [newBudget('eating out', 15000)]
  const list = [tx({ id: 'a', amount: 13000, category: 'eating out' } as Partial<TransactionFields>)]
  const draft = (fields: Partial<TransactionFields>): TransactionFields =>
    ({ description: 'Café', amount: 3000, type: 'expense', category: 'eating out', date: '2022-11-29', ...fields })

  it('says how far over the category’s budget an expense would take its month', () => {
    expect(overPlanBy(budgets, list, draft({}))).toBe(1000)
    expect(overPlanBy(budgets, list, draft({ amount: 2000 }))).toBeNull()
  })

  it('stays quiet for income, an unbudgeted category and another month', () => {
    expect(overPlanBy(budgets, list, draft({ type: 'income' }))).toBeNull()
    expect(overPlanBy(budgets, list, draft({ category: 'food' }))).toBeNull()
    expect(overPlanBy(budgets, list, draft({ date: '2022-12-01' }))).toBeNull()
  })

  it('leaves out the transaction being edited, so its old amount is not counted twice', () => {
    const [edited] = list
    expect(overPlanBy(budgets, list, draft({ amount: 16000 }), edited.id)).toBe(1000)
    expect(overPlanBy(budgets, list, draft({ amount: 14000 }), edited.id)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { categoryTones, categoryTotals } from '../domain/categoryTotals'
import { createTransaction, type TransactionType } from '../domain/transactions'

let added = 0
const tx = (category: string, amount = 100, type: TransactionType = 'expense') =>
  createTransaction({ description: category, amount, type, category, date: '2022-11-08' }, new Date(Date.UTC(2022, 10, 1, 0, 0, added++)))

describe('category totals', () => {
  it('adds each category up to the cent, spending first and largest first, then income', () => {
    expect(
      categoryTotals([
        tx('salary', 210000, 'income'), tx('food', 4010), tx('food', 395), tx('rent', 90000),
        tx('gifts', 500, 'income'), tx('freelance', 18000, 'income'), tx('freelance', 7410),
      ]),
    ).toEqual([
      { category: 'rent', income: 0, expenses: 90000 },
      { category: 'freelance', income: 18000, expenses: 7410 },
      { category: 'food', income: 0, expenses: 4405 },
      { category: 'salary', income: 210000, expenses: 0 },
      { category: 'gifts', income: 500, expenses: 0 },
    ])
  })
})

describe('category colours', () => {
  const names = ['food', 'housing', 'transport', 'utilities', 'health', 'salary']

  it('gives six categories six colours', () => {
    expect(new Set(categoryTones(names.map((name) => tx(name))).values()).size).toBe(6)
  })

  it('keeps each colour when transactions come, go or are listed in another order', () => {
    const list = names.slice(0, 4).map((name) => tx(name))
    const first = categoryTones(list)
    const next = categoryTones([tx('health'), ...list.toReversed().slice(0, 3)], first)
    for (const name of ['housing', 'transport', 'utilities']) expect(next.get(name)).toBe(first.get(name))
    expect(new Set(next.values()).size).toBe(4)
  })

  it('parts two that shared a colour once six or fewer are left', () => {
    const list = [...names, 'gifts'].map((name) => tx(name))
    const seven = categoryTones(list)
    const shared = list.find((t) => t.category !== 'gifts' && seven.get(t.category) === seven.get('gifts'))!
    const left = list.filter((t) => t !== list.find((o) => o !== shared && o.category !== 'gifts'))
    expect(new Set(categoryTones(left, seven).values()).size).toBe(6)
  })
})

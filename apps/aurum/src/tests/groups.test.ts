import { describe, expect, it } from 'vitest'
import { groupByDay } from '../domain/groups'
import { byDate, createTransaction, type Transaction, type TransactionFields } from '../domain/transactions'

const tx = (date: string, fields: Partial<TransactionFields> = {}): Transaction =>
  createTransaction({ description: date, amount: 100, type: 'expense', category: 'other', date, ...fields })

/** 'kind: dates' for each group of these days, as the list would be handed them. */
const grouped = (today: string, ...dates: string[]) =>
  groupByDay(dates.map((date) => tx(date)).sort(byDate), today)
    .map((group) => `${group.kind}: ${group.items.map((item) => item.date.slice(5)).join(' ')}`)

const spans = (today: string, ...dates: string[]) =>
  groupByDay(dates.map((date) => tx(date)).sort(byDate), today).map((group) => `${group.from} ${group.to}`)

describe('groupByDay in the current month', () => {
  it('names the days and weeks around a midweek today, future days first', () => {
    // 17 Nov 2022 is a Thursday; its week starts on Monday the 14th.
    expect(grouped('2022-11-17', '2022-11-30', '2022-11-18', '2022-11-17', '2022-11-16', '2022-11-15', '2022-11-14',
      '2022-11-13', '2022-11-07', '2022-11-06', '2022-11-01')).toEqual([
      'later: 11-30 11-18',
      'today: 11-17',
      'yesterday: 11-16',
      'thisWeek: 11-15 11-14',
      'lastWeek: 11-13 11-07',
      'earlier: 11-06 11-01',
    ])
  })

  it('calls Sunday yesterday on a Monday, and the rest of that week last week', () => {
    expect(grouped('2022-11-14', '2022-11-14', '2022-11-13', '2022-11-12', '2022-11-07'))
      .toEqual(['today: 11-14', 'yesterday: 11-13', 'lastWeek: 11-12 11-07'])
  })

  it('keeps a week that began in the month before to the days of this one', () => {
    // 2 Nov 2022 is a Wednesday.
    expect(grouped('2022-11-02', '2022-11-02', '2022-11-01')).toEqual(['today: 11-02', 'yesterday: 11-01'])
    // 13 Nov is a Sunday, so last week is 31 Oct to 6 Nov.
    expect(grouped('2022-11-13', '2022-11-06', '2022-11-01')).toEqual(['lastWeek: 11-06 11-01'])
  })

  it('steps back across the clock change and a leap day', () => {
    // Auckland moved its clocks on Sunday 25 Sep 2022.
    expect(grouped('2022-09-26', '2022-09-25', '2022-09-24')).toEqual(['yesterday: 09-25', 'lastWeek: 09-24'])
    expect(grouped('2024-03-01', '2024-03-01')).toEqual(['today: 03-01'])
    expect(grouped('2024-02-29', '2024-02-28', '2024-02-26')).toEqual(['yesterday: 02-28', 'thisWeek: 02-26'])
  })

  it('puts every transaction in exactly one group, and leaves out empty ones', () => {
    const list = Array.from({ length: 30 }, (_, day) => tx(`2022-11-${String(day + 1).padStart(2, '0')}`)).sort(byDate)
    for (const today of list.map((item) => item.date)) {
      const groups = groupByDay(list, today)
      expect(groups.flatMap((group) => group.items)).toEqual(list)
      expect(groups.every((group) => group.items.length > 0)).toBe(true)
    }
    expect(groupByDay([], '2022-11-17')).toEqual([])
  })
})

describe('groupByDay in another month', () => {
  it('cuts a past month into weeks from Monday, clipped to the month', () => {
    // 1 Oct 2022 is a Saturday and 31 Oct a Monday.
    const dates = ['2022-10-31', '2022-10-30', '2022-10-24', '2022-10-02', '2022-10-01']
    expect(grouped('2022-11-01', ...dates)).toEqual(['week: 10-31', 'week: 10-30 10-24', 'week: 10-02 10-01'])
    expect(spans('2022-11-01', ...dates)).toEqual(['2022-10-31 2022-10-31', '2022-10-24 2022-10-30', '2022-10-01 2022-10-02'])
  })

  it('reads a month of another year as past, the turn of the year included', () => {
    expect(grouped('2023-01-01', '2022-12-31')).toEqual(['week: 12-31'])
    expect(spans('2023-01-01', '2022-12-31')).toEqual(['2022-12-26 2022-12-31'])
  })

  it('holds a whole coming month as coming later', () => {
    expect(grouped('2022-11-17', '2022-12-31', '2022-12-01')).toEqual(['later: 12-31 12-01'])
  })
})

it('totals each group’s own rows, in cents', () => {
  const list = [
    tx('2022-11-17', { amount: 1010 }),
    tx('2022-11-17', { amount: 2020, type: 'income' }),
    tx('2022-11-17', { amount: 3030 }),
    tx('2022-11-16', { amount: 500, type: 'income' }),
  ]
  expect(groupByDay(list, '2022-11-17').map(({ key, income, expenses }) => ({ key, income, expenses }))).toEqual([
    { key: 'today', income: 2020, expenses: 4040 },
    { key: 'yesterday', income: 500, expenses: 0 },
  ])
})

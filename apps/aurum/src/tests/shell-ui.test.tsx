import { describe, expect, it } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, renderApp, setupApp } from './testing'

setupApp()

const recurring = (n: number, description: string, startOn: string, changes: Record<string, unknown> = {}) => ({
  id: `cccccccc-cccc-4ccc-8ccc-${String(n).padStart(12, '0')}`,
  user_id: 'ana',
  description,
  amount: 10,
  type: 'expense',
  category: 'home',
  frequency: 'monthly',
  start_on: startOn,
  paused: false,
  paused_on: null,
  resumed_on: null,
  created_at: `2022-11-01T08:00:0${n}Z`,
  updated_at: '2022-11-01T08:00:00Z',
  deleted_at: null,
  ...changes,
})

// Today is 8 November 2022.
async function signedIn(items: ReturnType<typeof recurring>[] = []) {
  const server = fakeServer()
  server.recurring.push(...items)
  await renderApp(server.client({ user: { id: 'ana' } }).client)
}

const comingRows = () => [...document.querySelectorAll('.coming__row')].map((row) => row.textContent)
const line = () => $('.ui-overview__line').textContent
const menuItem = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('.ui-view-menu__list button')].find((item) => item.textContent?.startsWith(name))!

describe('coming up', () => {
  it('lists the next three running items by their next date, counted from today', async () => {
    await signedIn([
      recurring(1, 'Insurance', '2022-03-01', { frequency: 'yearly' }),
      recurring(2, 'Rent', '2022-12-01'),
      recurring(3, 'Gym', '2022-11-02', { frequency: 'weekly' }),
      recurring(4, 'Paused', '2022-11-09', { paused: true, paused_on: '2022-11-01' }),
      recurring(5, 'Salary', '2022-11-30', { type: 'income', amount: 1850 }),
    ])
    const expected = ['9 NovGym€10.00', '30 NovSalary+€1,850.00', '1 DecRent€10.00']
    expect(comingRows()).toEqual(expected)
    click(buttonNamed('Plan'))
    expect(comingRows()).toEqual(expected)
  })

  it('is absent with no running item', async () => {
    await signedIn([recurring(1, 'Paused', '2022-11-09', { paused: true, paused_on: '2022-11-01' })])
    expect(document.getElementById('side-coming')).toBeNull()
  })
})

describe('the shell', () => {
  it('keeps the same sidebar across views, with the figure as one line for phones', async () => {
    await signedIn()
    const sidebar = $('.ui-desk__side')
    expect(line()).toBe('€0.00 left')
    for (const view of ['Plan', 'Insights', 'Month']) {
      click(buttonNamed(view))
      expect($('.ui-desk__side')).toBe(sidebar)
      expect(line()).toBe('€0.00 left')
    }
  })

  it('offers the views with their hints and New transaction last, and the pill on Month only', async () => {
    await signedIn()
    expect(document.querySelector('#new-transaction-pill')).not.toBeNull()
    click($('#view-menu'))
    expect([...document.querySelectorAll('.ui-view-menu__list button')].map((item) => item.textContent)).toEqual([
      'MonthWhat came in and went out',
      'PlanBudgets and recurring items',
      'InsightsTotals over time',
      'New transaction',
    ])
    click(menuItem('Plan'))
    expect(document.querySelector('#new-transaction-pill')).toBeNull()
  })

  it('opens New transaction from the view menu and gives focus back to the menu button', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    click($('#view-menu'))
    click(menuItem('New transaction'))
    expect(document.querySelector('dialog')).not.toBeNull()
    click(buttonNamed('Cancel'))
    expect(document.activeElement).toBe($('#view-menu'))
  })

  it('has no sidebar before sign-in', async () => {
    await renderApp(fakeServer().client(null).client)
    expect(document.querySelector('.ui-desk')).toBeNull()
  })
})

describe('the sidebar month', () => {
  it('follows the arrows, keeps that month on Insights and says when it is over', async () => {
    const server = fakeServer()
    server.transactions.push({
      id: 'dddddddd-dddd-4ddd-8ddd-000000000002',
      user_id: 'ana',
      description: 'Rent',
      amount: 60,
      type: 'expense',
      category: 'home',
      occurred_on: '2022-10-02',
      created_at: '2022-10-02T08:00:00Z',
      updated_at: '2022-10-02T08:00:00Z',
      deleted_at: null,
    })
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Plan'))
    click($('.month-arrows button'))
    click(buttonNamed('Insights'))
    expect($('.ui-overview__label').textContent).toBe('Over in October')
    expect(line()).toBe('€60.00 over')
  })
})

describe('the sidebar figures', () => {
  const figure = () => $('.aurum-side__figure').classList

  it('steps the handwriting down for a long amount, and writes what goes out in ink', async () => {
    await signedIn([recurring(1, 'Rent', '2022-12-01'), recurring(2, 'Salary', '2022-11-30', { type: 'income' })])
    expect(figure()).not.toContain('aurum-side__figure--long')
    const out = [...document.querySelectorAll('.coming__amount')].map((amount) => amount.classList.contains('amount--out'))
    expect(out).toEqual([false, true])
  })

  it('marks an amount too long for full size', async () => {
    const server = fakeServer()
    server.transactions.push({
      id: 'dddddddd-dddd-4ddd-8ddd-000000000001',
      user_id: 'ana',
      description: 'Windfall',
      amount: 123456.78,
      type: 'income',
      category: 'other',
      occurred_on: '2022-11-02',
      created_at: '2022-11-02T08:00:00Z',
      updated_at: '2022-11-02T08:00:00Z',
      deleted_at: null,
    })
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    expect(figure()).toContain('aurum-side__figure--long')
  })
})

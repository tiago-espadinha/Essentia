import { describe, expect, it } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, renderApp, setupApp, text } from './testing'

setupApp()

const row = (n: number, description: string, changes: Record<string, unknown> = {}) => ({
  id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(n).padStart(12, '0')}`,
  user_id: 'ana',
  description,
  amount: 10,
  type: 'expense',
  category: 'food',
  occurred_on: '2022-11-08',
  created_at: '2022-11-08T08:00:00Z',
  updated_at: '2022-11-08T08:00:00Z',
  deleted_at: null,
  ...changes,
})

// Today is 8 November 2022. November is in credit, October over, September has only
// spending, August nothing, July only income.
async function withMonths() {
  const server = fakeServer()
  server.transactions.push(
    row(1, 'Salary', { type: 'income', category: 'salary', amount: 2900, occurred_on: '2022-11-01' }),
    row(2, 'Rent', { category: 'home', amount: 780, occurred_on: '2022-11-01' }),
    row(3, 'Groceries', { amount: 880, occurred_on: '2022-11-05' }),
    row(4, 'Bonus', { type: 'income', category: 'salary', amount: 100, occurred_on: '2022-10-20' }),
    row(5, 'Holiday', { category: 'travel', amount: 400, occurred_on: '2022-10-12' }),
    row(6, 'Books', { amount: 60, occurred_on: '2022-09-03' }),
    row(7, 'Refund', { type: 'income', amount: 25, occurred_on: '2022-07-30' }),
  )
  await renderApp(server.client({ user: { id: 'ana' } }).client)
  return server
}

const figure = () => ({
  label: $('.ui-overview__label').textContent,
  value: $('.ui-overview__value').textContent,
  caption: $('.ui-overview__caption').textContent,
  meter: document.querySelector<HTMLElement>('.ui-overview__meter span')?.style.width ?? null,
})
const facts = () => [...document.querySelectorAll('.aurum-facts__row')].map((r) => r.textContent)
const rows = () => [...document.querySelectorAll('.row__description')].map((cell) => cell.textContent)
const previous = () => buttonNamed('Previous month')
const next = () => buttonNamed('Next month')

describe('the month', () => {
  it('opens on this month: what is left of its income, with the meter repeating it', async () => {
    await withMonths()
    expect($('h1').textContent).toBe('November')
    expect(figure()).toEqual({ label: 'Left in November', value: '€1,240.00', caption: 'of €2,900.00 in', meter: `${(1240 / 2900) * 100}%` })
    expect(facts()).toEqual(['In+€2,900.00', 'Out€1,660.00'])
    expect(rows()).toEqual(['Groceries', 'Salary', 'Rent'])
    expect([...document.querySelectorAll('.went__item')].map((item) => item.textContent)).toEqual(['food€880.00', 'home€780.00'])
    expect(next().disabled).toBe(true)
  })

  it('steps back through the months, a month over its income reading as over', async () => {
    await withMonths()
    click(previous())
    expect($('h1').textContent).toBe('October')
    expect(figure()).toEqual({ label: 'Over in October', value: '€300.00', caption: 'beyond €100.00 in', meter: '0%' })
    expect(facts()).toEqual(['In+€100.00', 'Out€400.00'])
    expect(rows()).toEqual(['Bonus', 'Holiday'])
    click(previous())
    expect(figure()).toEqual({ label: 'Over in September', value: '€60.00', caption: 'with nothing in', meter: null })
  })

  it('shows an empty month at zero, and stops at the first month with a transaction', async () => {
    await withMonths()
    for (let i = 0; i < 3; i++) click(previous())
    expect($('h1').textContent).toBe('August')
    expect(figure()).toEqual({ label: 'Left in August', value: '€0.00', caption: 'Nothing in yet', meter: null })
    expect(text()).toContain('Nothing in August.')
    expect(document.querySelector('[role="search"]')).toBeNull()
    click(previous())
    expect(figure()).toEqual({ label: 'Left in July', value: '€25.00', caption: 'of €25.00 in', meter: '100%' })
    expect(previous().disabled).toBe(true)
    click(next())
    expect($('h1').textContent).toBe('August')
  })

  it('hands focus to the other arrow at the end of the range', async () => {
    await withMonths()
    click(previous())
    next().focus()
    click(next())
    expect(next().disabled).toBe(true)
    expect(document.activeElement).toBe(previous())
  })

  it('keeps a month in reach while its last deletion can be undone', async () => {
    await withMonths()
    for (let i = 0; i < 4; i++) click(previous())
    expect($('h1').textContent).toBe('July')
    click(buttonNamed('Delete “Refund”'))
    expect($('h1').textContent).toBe('July')
    click(buttonNamed('Undo'))
    expect(rows()).toEqual(['Refund'])
  })

  it('reaches a month after this one that holds a transaction', async () => {
    const server = await withMonths()
    void server
    click(buttonNamed('New transaction'))
    const { type } = await import('./testing')
    type($<HTMLInputElement>('#new-amount'), '50')
    type($<HTMLInputElement>('#new-description'), 'Concert')
    type($<HTMLInputElement>('#new-date'), '2023-01-20')
    click(buttonNamed('Add'))
    expect($('h1').textContent).toBe('January 2023')
    expect(rows()).toEqual(['Concert'])
    expect(next().disabled).toBe(true)
  })

  it('shows no chart for six months without spending', async () => {
    await withMonths()
    expect(document.querySelector('.six-months')).not.toBeNull()
    // July's six months (February to July) hold only the refund, which is income.
    for (let i = 0; i < 4; i++) click(previous())
    expect(document.querySelector('.six-months')).toBeNull()
    expect(previous().disabled).toBe(true)
  })

  it('marks the chosen month among the six on the chart, with its spending', async () => {
    await withMonths()
    click(previous())
    const months = [...document.querySelectorAll('.six-months__month')]
    expect(months.map((m) => m.querySelector('.six-months__label')!.textContent)).toEqual(['May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct'])
    expect(months.map((m) => m.getAttribute('aria-current'))).toEqual([null, null, null, null, null, 'true'])
    expect(months[5].textContent).toContain('€400.00 out')
  })

  it('opens the month of a transaction found with Search', async () => {
    await withMonths()
    click(buttonNamed('Search'))
    const field = document.querySelector<HTMLInputElement>('dialog input')!
    const { type } = await import('./testing')
    type(field, 'Holiday')
    click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) => b.textContent?.includes('Holiday'))!)
    expect($('h1').textContent).toBe('October')
    expect(rows()).toContain('Holiday')
  })
})

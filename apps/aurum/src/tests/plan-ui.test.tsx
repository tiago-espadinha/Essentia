import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, picker, renderApp, setupApp, text, type } from './testing'

setupApp()

const stamp = '2022-11-01T08:00:00Z'
let n = 0
const tx = (description: string, category: string, amount: number, occurred_on: string, type = 'expense') => ({
  id: `dddddddd-dddd-4ddd-8ddd-${String(++n).padStart(12, '0')}`, user_id: 'ana', description, amount, type, category,
  occurred_on, created_at: stamp, updated_at: stamp, deleted_at: null,
})
const budget = (category: string, amount: number) => ({ user_id: 'ana', category, amount, updated_at: stamp, deleted_at: null })

// Today is 8 November 2022.
async function openPlan({ budgets = true } = {}) {
  const server = fakeServer()
  if (budgets) server.budgets.push(budget('home', 900), budget('food', 350), budget('eating out', 150))
  server.transactions.push(
    tx('Rent', 'home', 860, '2022-11-01'),
    tx('Groceries', 'food', 310, '2022-11-03'),
    tx('Dinners', 'eating out', 180, '2022-11-05'),
    tx('Metro', 'transport', 90, '2022-11-06'),
    tx('Salary', 'salary', 2900, '2022-11-01', 'income'),
    tx('Rent', 'home', 950, '2022-10-01'),
  )
  await renderApp(server.client({ user: { id: 'ana' } }).client)
  click(buttonNamed('Plan'))
  return server
}

const strip = () => [...document.querySelectorAll('.ui-stat-strip__figure')].map((figure) => figure.textContent)
const byCategory = () => [...document.querySelectorAll('.by-category__table tbody tr')].map((row) => row.textContent)

describe('Plan', () => {
  it('names the month and sets everything it spent against the plan', async () => {
    await openPlan()
    expect($('h1').textContent).toBe('November plan')
    expect($('main [role="group"]').getAttribute('aria-label')).toBe('November against the plan')
    expect(strip()).toEqual(['Planned€1,400.00', 'Spent€1,440.00', 'Over plan€40.00', 'Categories over1'])
    expect(byCategory()).toEqual(['eating out€150.00€180.00 · over', 'food€350.00€310.00', 'home€900.00€860.00'])
    expect(document.querySelector('.by-category__row--over th')?.textContent).toBe('eating out')
  })

  it('follows the month arrows, with the budget list beneath', async () => {
    await openPlan()
    click(buttonNamed('Previous month'))
    expect($('h1').textContent).toBe('October plan')
    expect(strip()).toEqual(['Planned€1,400.00', 'Spent€950.00', 'Under plan€450.00', 'Categories over1'])
    expect($('.insight .section-row').textContent).toContain('October 2022')
    expect(buttonNamed('Previous month').disabled).toBe(true)
  })

  it('shows dashes and points to the budget form until a budget is set', async () => {
    await openPlan({ budgets: false })
    expect(strip()).toEqual(['Planned—', 'Spent€1,440.00', 'Under plan—', 'Categories over—'])
    expect(text()).toContain('Set a monthly budget below, and the month shows against it here.')
    expect(document.querySelector('.by-category')).toBeNull()
  })

  it('narrows the budget rows by category and search, and leaves the figures whole', async () => {
    await openPlan()
    const whole = strip()
    click(picker('food'))
    expect(byCategory()).toEqual(['food€350.00€310.00'])
    expect([...document.querySelectorAll('.budget__name')].map((name) => name.textContent)).toEqual(['food'])
    expect($('.title-note').textContent).toBe('1 of 5 shown · €310.00 out')
    expect(strip()).toEqual(whole)
    click(picker('food'))
    click(picker('All categories'))
    type($<HTMLInputElement>('#search'), 'eat')
    expect(byCategory()).toEqual(['eating out€150.00€180.00 · over'])
    // A budget has no type, so the type leaves it.
    type($<HTMLInputElement>('#search'), '')
    click(picker('Income'))
    expect(byCategory()).toHaveLength(3)
  })

  it('narrows the recurring rows by type too, and offers to clear the filters when nothing matches', async () => {
    await openPlan()
    type($<HTMLInputElement>('#recurring-description'), 'Gym')
    type($<HTMLInputElement>('#recurring-amount'), '30')
    type($<HTMLInputElement>('#recurring-category'), 'health')
    act(() => $<HTMLFormElement>('.recurring-form').requestSubmit())
    const recurring = () => [...document.querySelectorAll('.rows .row__description')].map((row) => row.textContent)
    expect(recurring()).toContain('Gym')
    click(picker('Income'))
    expect(text()).toContain('No recurring item fits these filters.')
    click(buttonNamed('Clear filters'))
    expect(recurring()).toContain('Gym')
    expect(document.activeElement).toBe($('#recurring-description'))
    type($<HTMLInputElement>('#search'), 'holiday')
    expect(document.querySelector('.by-category')).toBeNull()
    expect(text()).toContain('No budget fits these filters.')
  })

  it('clears the filters when a budget or a recurring item is added, so it shows', async () => {
    await openPlan()
    click(picker('food'))
    type($<HTMLInputElement>('#budget-category'), 'transport')
    type($<HTMLInputElement>('#budget-amount'), '100')
    act(() => $<HTMLFormElement>('.budget-form').requestSubmit())
    expect(byCategory()).toHaveLength(4)
    click(picker('food'))
    type($<HTMLInputElement>('#budget-category'), 'food')
    type($<HTMLInputElement>('#budget-amount'), '400')
    act(() => $<HTMLFormElement>('.budget-form').requestSubmit())
    expect(byCategory()).toEqual(['food€400.00€310.00'])
    type($<HTMLInputElement>('#recurring-description'), 'Gym')
    type($<HTMLInputElement>('#recurring-amount'), '30')
    type($<HTMLInputElement>('#recurring-category'), 'health')
    act(() => $<HTMLFormElement>('.recurring-form').requestSubmit())
    expect($('.title-note').textContent).toBe('All transactions')
  })
})

import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, renderApp, setupApp, type, picker, setBudget } from './testing'

setupApp()

async function withData() {
  await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
  for (const line of ['Groceries €60 food', 'Lunch €12 food', 'Bus €2 transport', '+Salary €2100 salary']) {
    type($<HTMLInputElement>('#add-transaction'), line)
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
  }
  click(buttonNamed('Plan'))
  for (const [category, amount] of [['food', '200'], ['transport', '40']]) {
    setBudget(category, amount)
  }
}

const manage = () => click($<HTMLButtonElement>('#manage-categories'))
const categories = () =>
  [...document.querySelectorAll('.manage__row')].map((row) => [
    row.querySelector('.manage__name')!.textContent,
    row.querySelector('.manage__uses')!.textContent,
  ])
const escape = (element: Element) =>
  act(() => void element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))
const budgets = () => [...document.querySelectorAll('.budget__name')].map((name) => name.textContent)
const nameField = () => $<HTMLInputElement>('#category-name')
const submit = () => act(() => $<HTMLFormElement>('.manage__editor').requestSubmit())

function choose(id: string, value: string) {
  const select = $<HTMLSelectElement>(`#${id}`)
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

describe('categories', () => {
  it('offers Manage only once a category is in use', async () => {
    await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
    expect(document.querySelector('#manage-categories')).toBeNull()
    expect(document.querySelector('#find-button')).toBeNull()
  })

  it('manages a category that only a budget uses, with no transaction yet', async () => {
    await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Plan'))
    setBudget('food', '200')
    manage()
    expect(categories()).toEqual([['food', '€200.00 budget']])
    expect(document.querySelector('.ui-desk__filters input')).toBeNull()
    click(buttonNamed('Done'))
    click($<HTMLButtonElement>('#find-button'))
    expect(document.querySelector('#sheet-search')).toBeNull()
    expect(buttonNamed('Manage categories')).toBeTruthy()
  })

  it('lists every category in use with what uses it', async () => {
    await withData()
    manage()
    expect(categories()).toEqual([
      ['food', '2 transactions · €200.00 budget'],
      ['salary', '1 transaction'],
      ['transport', '1 transaction · €40.00 budget'],
    ])
  })

  it('refuses a blank or unchanged name, saying why', async () => {
    await withData()
    manage()
    click(buttonNamed('Rename “food”'))
    expect(document.activeElement).toBe(nameField())
    submit()
    expect($('#category-name-error').textContent).toBe('That is already its name.')
    expect(nameField().getAttribute('aria-invalid')).toBe('true')
    type(nameField(), '  ')
    submit()
    expect($('#category-name-error').textContent).toBe('Name the category.')
    click(buttonNamed('Cancel'))
    expect(categories()[0][0]).toBe('food')
  })

  it('renames a category everywhere, saying what will happen first', async () => {
    await withData()
    manage()
    click(buttonNamed('Rename “food”'))
    type(nameField(), 'Eating Out')
    expect($('#category-outcome').textContent).toBe('Moves to “eating out”: 2 transactions · €200.00 budget.')
    submit()
    expect(categories()[0]).toEqual(['eating out', '2 transactions · €200.00 budget'])
    expect(budgets()).toContain('eating out')
    expect(document.activeElement).toBe(buttonNamed('Rename “eating out”'))
    expect($('.manage [role="status"]').textContent).toBe('Everything filed under “food” is now under “eating out”.')
  })

  it('merges into an existing category, which keeps its own budget', async () => {
    await withData()
    manage()
    click(buttonNamed('Rename “transport”'))
    type(nameField(), 'food')
    expect($('#category-outcome').textContent).toBe(
      'Moves to “food”: 1 transaction · €40.00 budget. “food” already exists, so the two become one category. “food” keeps its €200.00 budget; the €40.00 budget of “transport” goes.',
    )
    expect(buttonNamed('Merge')).toBeTruthy()
    submit()
    expect(categories()).toEqual([
      ['food', '3 transactions · €200.00 budget'],
      ['salary', '1 transaction'],
    ])
    expect(budgets()).toEqual(['food'])
  })

  it('removes a category by moving its uses, deleting no transaction', async () => {
    await withData()
    manage()
    click(buttonNamed('Remove “salary”'))
    expect($<HTMLSelectElement>('#category-target').value).toBe('other')
    expect(document.activeElement).toBe($('#category-target'))
    choose('category-target', 'freelance')
    click(buttonNamed('Move and remove'))
    expect(document.activeElement).toBe(buttonNamed('Rename “freelance”'))
    expect(categories().map(([name]) => name)).toEqual(['food', 'freelance', 'transport'])
    click(buttonNamed('Done'))
    click(buttonNamed('Month'))
    expect(document.querySelectorAll('.rows .row')).toHaveLength(4)
  })

  it('keeps a category filter on the renamed category', async () => {
    await withData()
    click(buttonNamed('Month'))
    click(picker('food'))
    manage()
    click(buttonNamed('Rename “food”'))
    type(nameField(), 'groceries')
    submit()
    click(buttonNamed('Done'))
    expect(picker('groceries').getAttribute('aria-pressed')).toBe('true')
    expect([...document.querySelectorAll('.row__description')].map((cell) => cell.textContent)).toEqual(['Lunch', 'Groceries'])
  })

  it('keeps a category filter on where a removal files its uses', async () => {
    await withData()
    click(buttonNamed('Month'))
    click(picker('salary'))
    manage()
    click(buttonNamed('Remove “salary”'))
    click(buttonNamed('Move and remove'))
    click(buttonNamed('Done'))
    expect(picker('other').getAttribute('aria-pressed')).toBe('true')
  })

  it('counts every month, not only the shown one', async () => {
    await withData()
    click(buttonNamed('Month'))
    vi.setSystemTime(new Date('2022-12-08T09:00:00Z'))
    type($<HTMLInputElement>('#add-transaction'), 'Dinner €30 food')
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
    // December alone is shown, with one of the three.
    expect(document.querySelectorAll('.row--transaction')).toHaveLength(1)
    manage()
    expect(categories()[0]).toEqual(['food', '3 transactions · €200.00 budget'])
  })

  it('leaves everything as it was on Cancel or Esc, which keep the dialog open', async () => {
    await withData()
    manage()
    click(buttonNamed('Remove “food”'))
    click(buttonNamed('Cancel'))
    expect(document.querySelector('.manage__editor')).toBeNull()
    expect(categories()[0][0]).toBe('food')
    expect(document.activeElement).toBe(buttonNamed('Remove “food”'))
    click(buttonNamed('Rename “food”'))
    escape(nameField())
    expect(document.querySelector('dialog')).toBeTruthy()
    expect(document.activeElement).toBe(buttonNamed('Rename “food”'))
  })

  it('returns focus to Manage, or to Find when opened from the sheet', async () => {
    await withData()
    manage()
    click(buttonNamed('Done'))
    expect(document.activeElement).toBe($('#manage-categories'))
    click($<HTMLButtonElement>('#find-button'))
    click($<HTMLButtonElement>('dialog .aurum-find__manage'))
    expect(document.querySelectorAll('dialog')).toHaveLength(1)
    click(buttonNamed('Done'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
  })
})

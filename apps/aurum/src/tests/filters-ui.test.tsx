import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, deleteRow, picker, renderApp, rowButton, setupApp, text, type } from './testing'

setupApp()

async function withTransactions() {
  await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
  for (const line of ['+Salary €2100 salary', 'Rent €900 housing', 'Coffee €3.50', 'Groceries €40 food']) {
    type($<HTMLInputElement>('#add-transaction'), line)
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
  }
}

const rows = () => [...document.querySelectorAll('.row__description')].map((cell) => cell.textContent)

const pressed = () => [...$('.ui-desk__filters').querySelectorAll('[aria-pressed="true"]')].map((button) => button.textContent)
const categoryRows = () => [...$('.ui-desk__filters .category-list').querySelectorAll('button')].map((button) => button.textContent)
const search = () => $<HTMLInputElement>('#search')

describe('filtering transactions', () => {
  it('has no filters until there is something to filter', async () => {
    await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
    expect(document.querySelector('[role="search"]')).toBeNull()
    expect(document.querySelector('#find-button')).toBeNull()
  })

  it('lists what each category came to, spending first and largest first', async () => {
    await withTransactions()
    // Each row holds the amount for the eye and, after it, the amount with its direction.
    expect(categoryRows()).toEqual([
      'All categories, 4',
      'housing, €900.00Expenses €900.00',
      'food, €40.00Expenses €40.00',
      'other, €3.50Expenses €3.50',
      'salary, +€2,100.00Income €2,100.00',
    ])
    type($<HTMLInputElement>('#add-transaction'), '+Refund €5 food')
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
    expect(picker('food').textContent).toBe('food, +€5.00 · €40.00Income €5.00, Expenses €40.00')
  })

  it('shows one type at a time, with the count and net of what is shown', async () => {
    await withTransactions()
    expect(pressed()).toEqual(['All categories, 4'])
    expect(picker('Expenses').textContent).toBe('Expenses, 3')
    expect($('.title-note').textContent).toBe('All transactions')
    click(picker('Expenses'))
    expect(rows()).toEqual(['Groceries', 'Coffee', 'Rent'])
    expect($('.title-note').textContent).toBe('3 of 4 shown · €943.50 out')
    click(picker('Income'))
    expect(rows()).toEqual(['Salary'])
    // Pressing the chosen type again shows both.
    click(picker('Income'))
    expect(rows()).toHaveLength(4)
    // The overview keeps the whole month.
    expect($('.ui-overview__value').textContent).toBe('€1,156.50')
  })

  it('gives both directions when what is shown holds both', async () => {
    await withTransactions()
    type($<HTMLInputElement>('#add-transaction'), '+Refund €5 food')
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
    click(picker('food'))
    expect($('.title-note').textContent).toBe('2 of 5 shown · +€5.00 in · €40.00 out')
    type(search(), 'holiday')
    expect($('.title-note').textContent).toBe('0 of 5 shown')
  })

  it('combines search, category and type', async () => {
    await withTransactions()
    type(search(), 'co')
    expect(rows()).toEqual(['Coffee'])
    type(search(), '')
    click(picker('housing'))
    expect(rows()).toEqual(['Rent'])
    click(picker('Income'))
    expect(text()).toContain('Nothing matches.')
  })

  it('says when nothing matches, and clears the filters on request', async () => {
    await withTransactions()
    type(search(), 'holiday')
    expect(text()).toContain('Nothing matches.')
    click(buttonNamed('Clear filters'))
    expect(rows()).toHaveLength(4)
    expect(search().value).toBe('')
    expect(document.activeElement).toBe($('#add-transaction'))
  })

  it('clears the filters when a new transaction is added, so it shows', async () => {
    await withTransactions()
    click(picker('Income'))
    type($<HTMLInputElement>('#add-transaction'), 'Tea €2')
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
    expect(rows()).toContain('Tea')
    expect(picker('Income').getAttribute('aria-pressed')).toBe('false')
  })

  it('keeps a picked category the month has none of, and lapses it once nothing uses the name', async () => {
    await withTransactions()
    // Moving Coffee to October gives the arrows a month without housing.
    click(rowButton('Coffee'))
    type($<HTMLInputElement>('input[name="date"], #edit-date'), '2022-10-05')
    click(buttonNamed('Save'))
    click(buttonNamed('Next month'))
    click(picker('housing'))
    click(buttonNamed('Previous month'))
    expect(picker('housing').textContent).toBe('housing, €0.00€0.00')
    expect(pressed()).toEqual(['housing, €0.00€0.00'])
    click(buttonNamed('Next month'))
    deleteRow('Rent')
    expect(rows()).toHaveLength(2)
    expect(pressed()).toEqual(['All categories, 2'])
  })

  it('drops the filters with the last transaction, which takes their controls with it', async () => {
    await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
    type($<HTMLInputElement>('#add-transaction'), 'Coffee €3.50')
    act(() => $<HTMLFormElement>('form.add').requestSubmit())
    click(picker('Expenses'))
    deleteRow('Coffee')
    click(buttonNamed('Plan'))
    expect(document.querySelector('.title-note')).toBeNull()
    expect(document.querySelector('.ui-desk__filters [aria-pressed="true"]')).toBeNull()
  })

  it('moves focus to the add field when an edit takes the row out of the filter', async () => {
    await withTransactions()
    click(picker('Expenses'))
    click(rowButton('Coffee'))
    click($('input[name="edit-type"][value="income"]'))
    click(buttonNamed('Save'))
    expect(rows()).not.toContain('Coffee')
    expect(document.activeElement).toBe($('#add-transaction'))
  })

  it('holds the same filters in the Find sheet, counted on its button', async () => {
    await withTransactions()
    const find = () => $<HTMLButtonElement>('#find-button')
    expect(find().textContent).toBe('Find')
    click(picker('food'))
    click(find())
    const sheet = 'dialog[open] .ui-find-sheet'
    expect(picker('food', sheet).hasAttribute('data-autofocus')).toBe(true)
    click(picker('Expenses', sheet))
    type($<HTMLInputElement>('#sheet-search'), 'gro')
    expect(find().textContent).toBe('Find, 3 active')
    expect(rows()).toEqual(['Groceries'])
    click(buttonNamed('Clear all'))
    expect(rows()).toHaveLength(4)
    expect(find().textContent).toBe('Find')
    click(buttonNamed('Done'))
    expect(document.querySelector('.ui-find-sheet')).toBeNull()
    expect(document.activeElement).toBe(find())
  })
})

describe('where the add field is hidden', () => {
  /** jsdom applies no CSS, so stand in for the phone rule: the hidden field takes no focus. */
  async function onPhone() {
    await withTransactions()
    const focus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options) {
      if (this.id !== 'add-transaction') focus.call(this, options)
    })
    // The loop above left the field focused, as a phone never would.
    $<HTMLInputElement>('#add-transaction').blur()
  }
  const pill = () => $('#new-transaction-pill')

  it('gives the pill focus after clearing filters that left nothing', async () => {
    await onPhone()
    type(search(), 'holiday')
    click(buttonNamed('Clear filters'))
    expect(document.activeElement).toBe(pill())
  })

  it('gives the pill focus when an edit takes the row out of the filter', async () => {
    await onPhone()
    click(picker('Expenses'))
    click(rowButton('Coffee'))
    click($('input[name="edit-type"][value="income"]'))
    click(buttonNamed('Save'))
    expect(document.activeElement).toBe(pill())
  })

  it('gives the pill focus when the last row is deleted', async () => {
    await onPhone()
    for (const line of ['Salary', 'Rent', 'Coffee', 'Groceries']) deleteRow(line)
    expect(document.activeElement).toBe(pill())
  })
})

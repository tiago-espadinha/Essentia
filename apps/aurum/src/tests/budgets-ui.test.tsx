import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { fakeServer } from './fakeServer'
import { $, buttonNamed, click, picker, renderApp, setBudget, setupApp, text, type } from './testing'

setupApp()

async function signedIn() {
  await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
}

function quickAdd(line: string) {
  const field = $<HTMLInputElement>('#add-transaction')
  type(field, line)
  act(() => field.form!.requestSubmit())
}

const names = () => [...document.querySelectorAll('.budget__name')].map((name) => name.textContent)
const cells = () =>
  [...document.querySelectorAll('.budget')].map((row) => ['.budget__spent', '.budget__of', '.budget__left'].map((cell) => row.querySelector(cell)!.textContent))
const limit = (category: string) => document.getElementById(`limit-${encodeURIComponent(category)}`) as HTMLInputElement
const status = () => $('.budgets [role="status"]:not(.skeleton)').textContent
const writes = () => localStorage.getItem('essentia-aurum-budgets')

function press(field: HTMLInputElement, key: string) {
  act(() => {
    field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
}

function enter(category: string, value: string) {
  act(() => limit(category).focus())
  type(limit(category), value)
  press(limit(category), 'Enter')
}

async function withBudgets() {
  await signedIn()
  click(buttonNamed('Plan'))
  setBudget('food', '100')
  setBudget('eating out', '40')
}

describe('budgets', () => {
  it('starts with none, and says a limit applies to every month', async () => {
    await signedIn()
    click(buttonNamed('Plan'))
    expect(buttonNamed('Plan').getAttribute('aria-current')).toBe('true')
    expect(text()).toContain('No budgets yet.')
    expect(text()).toContain('A limit applies to every month, past ones too.')
  })

  it('sets this month’s spending against each limit, saying over in words', async () => {
    await signedIn()
    quickAdd('Groceries €60 food')
    quickAdd('Lunch €50 food')
    quickAdd('Bus €2 transport')
    click(buttonNamed('Plan'))
    setBudget(' Food ', '100')
    setBudget('transport', '40,50')
    expect(cells()).toEqual([
      ['€110.00', 'of €100.00', '€10.00 over'],
      ['€2.00', 'of €40.50', '€38.50 left'],
    ])
    expect(names()).toEqual(['food', 'transport'])
    expect(limit('food').value).toBe('100.00')
    expect($('.budget').className).toContain('budget--over')
    expect(buttonNamed('food: €110.00 of €100.00, €10.00 over. Change the limit')).toBeTruthy()
    expect(status()).toBe('Budget for transport set to €40.50 a month.')
  })

  it('saves a limit typed in place on Enter and on leaving the field', async () => {
    await withBudgets()
    enter('food', '150')
    expect(limit('food').value).toBe('150.00')
    expect(status()).toBe('Budget for food set to €150.00 a month.')
    act(() => limit('food').focus())
    type(limit('food'), '175,5')
    act(() => limit('food').blur())
    expect(limit('food').value).toBe('175.50')
    expect(status()).toBe('Budget for food set to €175.50 a month.')
  })

  it('writes nothing when cancelled with Escape, unchanged, or bad, and says why', async () => {
    await withBudgets()
    const before = writes()
    act(() => limit('food').focus())
    type(limit('food'), '500')
    press(limit('food'), 'Escape')
    expect(limit('food').value).toBe('100.00')
    enter('food', '100,00')
    enter('food', 'lots')
    expect($('.budget__field .field-error').textContent).toBe('Enter a monthly limit, like 200 or 150.50.')
    expect(limit('food').getAttribute('aria-invalid')).toBe('true')
    act(() => limit('food').blur())
    expect(limit('food').value).toBe('lots')
    press(limit('food'), 'Escape')
    expect(limit('food').value).toBe('100.00')
    expect(document.querySelector('.field-error')).toBeNull()
    expect(writes()).toBe(before)
  })

  it('removes a budget when its limit is emptied, moving focus on, and offers it back', async () => {
    await withBudgets()
    enter('eating out', '')
    expect(names()).toEqual(['food'])
    expect(document.activeElement).toBe(limit('food'))
    expect($('.toasts').textContent).toContain('Budget for eating out removed.')
    click(buttonNamed('Undo'))
    expect(names()).toEqual(['eating out', 'food'])
    expect(limit('eating out').value).toBe('40.00')
    expect(document.activeElement).toBe(limit('eating out'))
    expect($('.toasts').textContent).toBe('')
  })

  it('removes on leaving an emptied field, and focuses “Set a budget” when none is left', async () => {
    await signedIn()
    click(buttonNamed('Plan'))
    setBudget('food', '100')
    enter('food', ' ')
    expect(text()).toContain('No budgets yet.')
    expect(document.activeElement).toBe(buttonNamed('Set a budget'))
    setBudget('food', '80')
    expect($('.toasts').textContent).toBe('')
    act(() => limit('food').focus())
    type(limit('food'), '')
    act(() => limit('food').blur())
    expect(text()).toContain('No budgets yet.')
  })

  it('brings a removed budget back into view from another view and past a filter', async () => {
    await signedIn()
    quickAdd('Lunch €5 food')
    click(buttonNamed('Plan'))
    setBudget('food', '100')
    setBudget('eating out', '40')
    enter('eating out', '')
    click(picker('food'))
    click(buttonNamed('Month'))
    click(buttonNamed('Undo'))
    expect(buttonNamed('Plan').getAttribute('aria-current')).toBe('true')
    expect(names()).toEqual(['eating out', 'food'])
  })

  it('refuses a dialog with nothing named, a bad limit or a category that has one', async () => {
    await withBudgets()
    setBudget('', 'lots')
    expect($('#budget-category-error').textContent).toBe('Name the category this limit is for.')
    expect($('#budget-amount-error').textContent).toBe('Enter a monthly limit, like 200 or 150.50.')
    expect(document.activeElement).toBe($('#budget-category'))
    type($<HTMLInputElement>('#budget-category'), 'Food')
    expect(document.querySelector('#budget-category-error')).toBeNull()
    act(() => $<HTMLFormElement>('#budget-form').requestSubmit())
    expect($('#budget-category-error').textContent).toBe('That category already has a budget.')
    click(buttonNamed('Cancel'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(limit('food').value).toBe('100.00')
  })

  it('changes a limit from a row’s button, leaving it unwritten when unchanged', async () => {
    await withBudgets()
    const open = () => click(buttonNamed(/^food: /))
    const before = writes()
    open()
    expect($<HTMLInputElement>('#budget-amount').value).toBe('100.00')
    expect(document.querySelector('#budget-category')).toBeNull()
    act(() => $<HTMLFormElement>('#budget-form').requestSubmit())
    expect(document.querySelector('dialog')).toBeNull()
    expect(writes()).toBe(before)
    open()
    type($<HTMLInputElement>('#budget-amount'), '120')
    act(() => $<HTMLFormElement>('#budget-form').requestSubmit())
    expect(limit('food').value).toBe('120.00')
    expect(document.activeElement).toBe(buttonNamed(/^food: /))
  })

  it('removes from the dialog, by Remove or an empty limit', async () => {
    await withBudgets()
    click(buttonNamed(/^eating out: /))
    click(buttonNamed('Remove'))
    expect(names()).toEqual(['food'])
    expect(document.activeElement).toBe(limit('food'))
    expect($('.toasts').textContent).toContain('Budget for eating out removed.')
    click(buttonNamed(/^food: /))
    type($<HTMLInputElement>('#budget-amount'), '')
    act(() => $<HTMLFormElement>('#budget-form').requestSubmit())
    expect(text()).toContain('No budgets yet.')
    expect(document.activeElement).toBe(buttonNamed('Set a budget'))
  })
})

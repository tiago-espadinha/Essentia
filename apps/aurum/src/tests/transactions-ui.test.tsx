import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TOAST_MS } from '@essentia/ui'
import { fakeServer, settle } from './fakeServer'
import { $, buttonNamed, click, deleteRow, renderApp, rowButton, setupApp, text, type, picker } from './testing'

setupApp()

async function signedIn() {
  const server = fakeServer()
  const device = server.client({ user: { id: 'ana' } })
  await renderApp(device.client)
  return { server, device }
}

const addField = () => $<HTMLInputElement>('#add-transaction')
const rows = () => [...document.querySelectorAll('.row')].map((row) => row.querySelector('.row__description')!.textContent)
const amounts = () => [...document.querySelectorAll('.row__amount')].map((cell) => cell.textContent)

function quickAdd(line: string) {
  type(addField(), line)
  act(() => addField().form!.requestSubmit())
}

function field(id: string) {
  return $<HTMLInputElement>(`#${id}`)
}

describe('adding transactions', () => {
  it('starts empty, with the add field as the action', async () => {
    await signedIn()
    expect(text()).toContain('Nothing recorded yet.')
    expect($('.ui-overview__value').textContent).toBe('€0.00')
  })

  it('adds a line as an expense dated today, clears the field and keeps focus', async () => {
    await signedIn()
    addField().focus()
    quickAdd('Coffee €3.50')
    expect(rows()).toEqual(['Coffee'])
    expect(amounts()).toEqual(['€3.50'])
    expect(rowButton('Coffee').getAttribute('aria-label')).toBe('Coffee, Expense €3.50, other, Tue 8 Nov')
    expect(addField().value).toBe('')
    expect(document.activeElement).toBe(addField())
  })

  it('records income with a leading plus and updates the totals', async () => {
    await signedIn()
    quickAdd('+Salary €2100')
    quickAdd('Rent €900 housing')
    expect(rows()).toEqual(['Rent', 'Salary'])
    expect($('.ui-overview__value').textContent).toBe('€1,200.00')
    expect(text()).toContain('housing')
    expect(document.querySelector('.amount--income.row__amount')?.textContent).toBe('+€2,100.00')
  })

  it('explains the format when a line has no amount, and keeps what was typed', async () => {
    await signedIn()
    quickAdd('Coffee')
    expect($('[role="alert"]').textContent).toContain('like “Coffee €3.50”')
    expect(addField().getAttribute('aria-invalid')).toBe('true')
    expect(addField().value).toBe('Coffee')
    expect(rows()).toEqual([])
  })

  it.each(['coffee +3.50', '+ coffee 3.50'])('records %j as income of 3.50 and reaches the account', async (line) => {
    const { server } = await signedIn()
    quickAdd(line)
    expect(rows()).toEqual(['coffee'])
    expect(amounts()).toEqual(['+€3.50'])
    await settle()
    expect(server.transactions).toMatchObject([{ description: 'coffee', amount: 3.5, type: 'income' }])
  })

  it('says in words, as well as colour, when a line will be income', async () => {
    await signedIn()
    const hint = () => $('#add-transaction-hint')
    type(addField(), 'coffee +3.50')
    expect(addField().classList.contains('input--income')).toBe(true)
    expect(hint().textContent).toBe('Will be added as income. End with a category to file it.')
    expect(hint().getAttribute('aria-live')).toBe('polite')
    expect(addField().getAttribute('aria-describedby')).toBe('add-transaction-hint')
    type(addField(), 'coffee 3.50')
    expect(addField().classList.contains('input--income')).toBe(false)
    expect(hint().textContent).toContain('A + at the start or on the amount records income.')
  })

  it('says which category a line will be filed under, the account’s own ones included', async () => {
    await signedIn()
    const hint = () => $('#add-transaction-hint').textContent
    type(addField(), 'Rent €900 housing')
    expect(hint()).toBe('Will be filed under “housing”.')
    type(addField(), 'Invoice +450 freelance')
    expect(hint()).toBe('Will be added as income under “freelance”.')
    quickAdd('Vet €45')
    click(rowButton('Vet'))
    type(field('edit-category'), 'Pets')
    act(() => field('edit-category').form!.requestSubmit())
    type(addField(), 'Food €12 pets')
    expect(hint()).toBe('Will be filed under “pets”.')
    click(rowButton('Vet'))
    expect([...document.querySelectorAll('#edit-categories option')].map((option) => option.getAttribute('value')).at(-1)).toBe('pets')
  })

  it('shows a refused line as an error, never as income', async () => {
    await signedIn()
    quickAdd('+coffee -€3.50')
    expect(addField().getAttribute('aria-invalid')).toBe('true')
    expect(addField().classList.contains('input--income')).toBe(false)
    expect($('[role="alert"]').textContent).toContain('like “Coffee €3.50”')
    expect(rows()).toEqual([])
  })

  it('reaches the account', async () => {
    const { server } = await signedIn()
    quickAdd('Coffee €3.50')
    await settle()
    expect(server.transactions).toMatchObject([{ description: 'Coffee', amount: 3.5, type: 'expense' }])
  })
})

describe('editing a transaction', () => {
  it('changes every field, and focus returns to the row', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    click(rowButton('Coffee'))
    expect($('dialog').hasAttribute('open')).toBe(true)
    expect(document.activeElement).toBe(field('edit-amount'))
    expect(field('edit-amount').value).toBe('3.50')

    type(field('edit-description'), 'Refund')
    type(field('edit-amount'), '12,40')
    click($('input[name="edit-type"][value="income"]'))
    type(field('edit-category'), 'Gifts')
    type(field('edit-date'), '2022-11-01')
    click(buttonNamed('Save'))

    expect(document.querySelector('dialog')).toBeNull()
    expect(rows()).toEqual(['Refund'])
    expect(amounts()).toEqual(['+€12.40'])
    expect(text()).toContain('1 Nov')
    expect(text()).toContain('gifts')
    expect(document.activeElement?.id).toMatch(/-edit$/)
  })

  it('shows what to fix and moves to the first field in error', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    click(rowButton('Coffee'))
    type(field('edit-description'), ' ')
    type(field('edit-amount'), '-2')
    click(buttonNamed('Save'))
    expect($('#edit-description-error').textContent).toBe('Describe the transaction.')
    expect($('#edit-amount-error').textContent).toBe('Enter an amount above zero, like 3.50.')
    expect(field('edit-amount').getAttribute('aria-describedby')).toBe('edit-amount-error')
    expect(document.activeElement).toBe(field('edit-amount'))
    expect(rows()).toEqual(['Coffee'])
  })

  it('changes nothing on cancel', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    click(rowButton('Coffee'))
    type(field('edit-description'), 'Tea')
    click(buttonNamed('Cancel'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(rows()).toEqual(['Coffee'])
  })

  it('closes when a sync removes the transaction being edited', async () => {
    const { server } = await signedIn()
    quickAdd('Coffee €3.50')
    await settle()
    click(rowButton('Coffee'))
    server.transactions[0].deleted_at = '2022-11-08T12:00:00.000Z'
    server.transactions[0].updated_at = '2022-11-08T12:00:00.000Z'
    await settle(() => document.dispatchEvent(new Event('visibilitychange')))
    expect(rows()).toEqual([])
    expect(document.querySelector('dialog')).toBeNull()
  })
})

describe('deleting a transaction', () => {
  it('removes it at once with an undo, and focus moves to the next row', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    quickAdd('Lunch €12')
    deleteRow('Lunch')
    expect(rows()).toEqual(['Coffee'])
    expect($('.toasts').textContent).toContain('Deleted “Lunch”.')
    expect(document.activeElement).toBe(rowButton('Coffee'))

    click(buttonNamed('Undo'))
    expect(rows()).toEqual(['Lunch', 'Coffee'])
    expect($('.toasts').textContent).toBe('')
    expect(document.activeElement).toBe(rowButton('Lunch'))
  })

  it('moves focus to the add field when the last one goes', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    deleteRow('Coffee')
    expect(text()).toContain('Nothing recorded yet.')
    expect(document.activeElement).toBe(addField())
  })

  it('drops the undo once something new is added', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    deleteRow('Coffee')
    quickAdd('Tea €2')
    expect($('.toasts').textContent).toBe('')
  })

  const wait = (ms: number) => act(async () => { vi.advanceTimersByTime(ms) })

  it('closes the dialog and keeps the undo for five seconds', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    deleteRow('Coffee')
    expect(document.querySelector('dialog')).toBeNull()
    await wait(TOAST_MS - 1)
    expect($('.toasts').textContent).toContain('Deleted “Coffee”.')
    await wait(1)
    expect($('.toasts').textContent).toBe('')
  })

  it('keeps the undo on another view, and Undo returns to the month and the row', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    deleteRow('Coffee')
    await wait(TOAST_MS - 1000)
    click(buttonNamed('Plan'))
    await wait(999)
    click(buttonNamed('Undo'))
    expect(rows()).toEqual(['Coffee'])
    expect(document.activeElement).toBe(rowButton('Coffee'))
  })

  it('stays on an emptied month after the undo has gone', async () => {
    await signedIn()
    addOn('2022-10-05', 'Books')
    deleteRow('Books')
    await wait(TOAST_MS)
    expect($('.ui-title-row').textContent).toContain('October')
    click(buttonNamed('Next month'))
    expect(buttonNamed('Previous month').disabled).toBe(true)
  })

  it('drops a filter picked since the deletion that would hide what comes back', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    quickAdd('+Salary €2100')
    deleteRow('Coffee')
    click(picker('Income'))
    click(buttonNamed('Undo'))
    expect(rows()).toContain('Coffee')
    expect(document.activeElement).toBe(rowButton('Coffee'))
  })

  it('brings back a deletion the account has already received', async () => {
    const { server } = await signedIn()
    quickAdd('Coffee €3.50')
    await settle()
    deleteRow('Coffee')
    await settle()
    click(buttonNamed('Undo'))
    await settle()
    expect(rows()).toEqual(['Coffee'])
    expect(server.transactions[0].deleted_at).toBeNull()
  })

  it('sends the deletion to the account', async () => {
    const { server } = await signedIn()
    quickAdd('Coffee €3.50')
    await settle()
    deleteRow('Coffee')
    await settle()
    expect(server.transactions[0].deleted_at).not.toBeNull()
  })
  it('drops the undo when another account signs in straight after', async () => {
    const { device } = await signedIn()
    quickAdd('Coffee €3.50')
    deleteRow('Coffee')
    await device.signInAs('ben')
    expect($('.toasts').textContent).toBe('')
  })
})

const headings = () => [...document.querySelectorAll('.transaction-group__title')].map((title) => title.textContent)
const sums = () => [...document.querySelectorAll('.transaction-group__totals')].map((total) => total.textContent)

function addOn(date: string, description: string, amount = '1') {
  click(buttonNamed('New transaction'))
  type(field('new-amount'), amount)
  type(field('new-description'), description)
  type(field('new-date'), date)
  click($('dialog button[type="submit"]'))
}

describe('the month by day', () => {
  it('heads each group with its name and what it adds up to', async () => {
    await signedIn()
    addOn('2022-11-08', 'Coffee', '3.50')
    quickAdd('+Salary €2100')
    addOn('2022-11-07', 'Lunch', '12')
    addOn('2022-11-02', 'Rent', '900')
    addOn('2022-11-20', 'Concert', '40')

    expect(headings()).toEqual(['Coming later', 'Today', 'Yesterday', 'Last week'])
    expect(sums()).toEqual(['€40.00 out', '+€2,100.00 in · €3.50 out', '€12.00 out', '€900.00 out'])
    expect(rows()).toEqual(['Concert', 'Salary', 'Coffee', 'Lunch', 'Rent'])
    // Under Today and Yesterday the heading says the day, so the row does not.
    const dates = [...document.querySelectorAll('.row--transaction')].map((row) => row.querySelector('.row__date')?.textContent ?? '')
    expect(dates).toEqual([' · Sun 20 Nov', '', '', '', ' · Wed 2 Nov'])
  })

  it('adds up only the rows that fit the filters', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    quickAdd('+Salary €2100')
    click(picker('Income'))
    expect(sums()).toEqual(['+€2,100.00 in'])
  })

  it('heads a past month’s weeks by their dates', async () => {
    await signedIn()
    addOn('2022-10-01', 'Gym')
    addOn('2022-10-31', 'Sweets')
    addOn('2022-10-12', 'Books')
    expect(headings()).toEqual(['31 Oct', '10 Oct – 16 Oct', '1 Oct – 2 Oct'])
  })

  it.each(['by the clock', 'on coming back to the tab'])('regroups at midnight %s, keeping the focused row', async (how) => {
    await signedIn()
    quickAdd('Coffee €3.50')
    rowButton('Coffee').focus()
    await act(async () => {
      if (how === 'by the clock') vi.advanceTimersByTime(3 * 60 * 60 * 1000)
      else {
        vi.setSystemTime(new Date('2022-11-08T12:00:00Z'))
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
    expect(headings()).toEqual(['Yesterday'])
    expect(rows()).toEqual(['Coffee'])
    expect(document.activeElement).toBe(rowButton('Coffee'))
  })

  it('leaves focus where the reader moved it when midnight regroups', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    rowButton('Coffee').focus()
    rowButton('Coffee').blur()
    await act(async () => { vi.advanceTimersByTime(3 * 60 * 60 * 1000) })
    expect(document.activeElement).toBe(document.body)
  })
})

describe('opening a row', () => {
  it('offers Delete when editing and not on a new transaction', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    click(buttonNamed('New transaction'))
    expect(() => buttonNamed('Delete')).toThrow()
    click(buttonNamed('Cancel'))
    click(rowButton('Coffee'))
    expect(buttonNamed('Delete').type).toBe('button')
  })
})

describe('the dialog', () => {
  const chip = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.category-chips button')].find((button) => button.textContent === name)!
  const pressed = () => [...document.querySelectorAll('.category-chips [aria-pressed="true"]')].map((button) => button.textContent)

  it('fills the category from a chip, offering those of the type', async () => {
    await signedIn()
    click(buttonNamed('New transaction'))
    expect(pressed()).toEqual([])
    click(chip('food'))
    expect(field('new-category').value).toBe('food')
    expect(pressed()).toEqual(['food'])
    type(field('new-category'), ' Transport ')
    expect(pressed()).toEqual(['transport'])
    click($('input[name="new-type"][value="income"]'))
    expect(chip('salary')).toBeDefined()
    expect(chip('food')).toBeUndefined()
  })
})

import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { fakeServer, settle } from './fakeServer'
import { $, buttonNamed, click, renderApp, rowButton, setupApp, text, type } from './testing'

setupApp()

const stamp = '2022-11-01T08:00:00Z'

// Today is 8 November 2022; eating out has €150 a month and €130 spent so far.
async function signedIn({ withBudget = true } = {}) {
  const server = fakeServer()
  if (withBudget) server.budgets.push({ user_id: 'ana', category: 'eating out', amount: 150, updated_at: stamp, deleted_at: null })
  server.transactions.push({
    id: 'cccccccc-cccc-4ccc-8ccc-000000000001', user_id: 'ana', description: 'Dinner', amount: 130, type: 'expense',
    category: 'eating out', occurred_on: '2022-11-02', created_at: stamp, updated_at: stamp, deleted_at: null,
  })
  await renderApp(server.client({ user: { id: 'ana' } }).client)
  return server
}

const field = (id: string) => $<HTMLInputElement>(`#${id}`)
const rows = () => [...document.querySelectorAll('.row__description')].map((cell) => cell.textContent)
const submit = () => act(() => field('new-amount').form!.requestSubmit())

describe('New transaction', () => {
  it('opens from the header on the amount, as an expense dated today', async () => {
    await signedIn()
    const opener = buttonNamed('New transaction')
    expect(opener.id).toBe('new-transaction')
    click(opener)
    expect($('dialog').hasAttribute('open')).toBe(true)
    expect($('#new-title').textContent).toBe('New transaction')
    expect(document.activeElement).toBe(field('new-amount'))
    expect($<HTMLInputElement>('input[name="new-type"][value="expense"]').checked).toBe(true)
    expect(field('new-date').value).toBe('2022-11-08')
    expect(field('new-description').value).toBe('')
  })

  it('adds an expense, closes, lists it in its month and gives focus back to the opener', async () => {
    const server = await signedIn()
    click(buttonNamed('New transaction'))
    type(field('new-amount'), '18,40')
    type(field('new-description'), 'Café Império')
    type(field('new-category'), 'Eating out')
    click($('dialog button[type="submit"]'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(rows()).toEqual(['Café Império', 'Dinner'])
    expect(document.activeElement).toBe(buttonNamed('New transaction'))
    await settle()
    expect(server.transactions.map((t) => t.description)).toContain('Café Império')
  })

  it('records income, and shows the month of a transaction dated in another', async () => {
    await signedIn()
    click(buttonNamed('New transaction'))
    click($('input[name="new-type"][value="income"]'))
    type(field('new-amount'), '300')
    type(field('new-description'), 'Refund')
    type(field('new-date'), '2022-10-15')
    submit()
    expect($('h1').textContent).toBe('October')
    expect(rows()).toEqual(['Refund'])
    expect($('.row__amount').textContent).toBe('+€300.00')
  })

  it('says what to fix and moves to the first field in error, adding nothing', async () => {
    await signedIn()
    click(buttonNamed('New transaction'))
    type(field('new-description'), 'Something')
    submit()
    expect($('#new-amount-error').textContent).toBe('Enter an amount.')
    expect(document.activeElement).toBe(field('new-amount'))
    expect(rows()).toEqual(['Dinner'])
  })

  it('says when an expense would take its category over this month’s budget', async () => {
    await signedIn()
    click(buttonNamed('New transaction'))
    type(field('new-description'), 'Café')
    type(field('new-category'), 'eating out')
    type(field('new-amount'), '10')
    expect($('.dialog__hint').textContent).toBe('')
    type(field('new-amount'), '48')
    expect($('.dialog__hint').textContent).toBe('This puts eating out €28.00 over plan.')
    click($('input[name="new-type"][value="income"]'))
    expect($('.dialog__hint').textContent).toBe('')
  })

  it('stays quiet without a budget for the category', async () => {
    await signedIn({ withBudget: false })
    click(buttonNamed('New transaction'))
    type(field('new-description'), 'Café')
    type(field('new-category'), 'eating out')
    type(field('new-amount'), '480')
    expect($('.dialog__hint').textContent).toBe('')
  })

  it('leaves the edited amount out of the hint when editing', async () => {
    await signedIn()
    click(rowButton('Dinner'))
    expect($('.dialog__hint').textContent).toBe('')
    type(field('edit-amount'), '160')
    expect($('.dialog__hint').textContent).toBe('This puts eating out €10.00 over plan.')
  })

  it('says first how far over the category already is', async () => {
    await signedIn()
    click(rowButton('Dinner'))
    type(field('edit-amount'), '160')
    click(buttonNamed('Save'))
    click(buttonNamed('New transaction'))
    type(field('new-description'), 'Café')
    type(field('new-category'), 'eating out')
    type(field('new-amount'), '5')
    expect($('.dialog__hint').textContent).toBe('Eating out is already €10.00 over its €150.00 budget. This makes it €15.00 over.')
  })

  it('changes nothing on Cancel and opens from the phone pill too, giving focus back to it', async () => {
    await signedIn()
    const pill = $<HTMLButtonElement>('#new-transaction-pill')
    click(pill)
    type(field('new-amount'), '5')
    click(buttonNamed('Cancel'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(rows()).toEqual(['Dinner'])
    expect(document.activeElement).toBe(pill)
  })

  it('is not offered before sign-in', async () => {
    await renderApp(fakeServer().client(null).client)
    expect(document.querySelector('#new-transaction')).toBeNull()
    expect(document.querySelector('#new-transaction-pill')).toBeNull()
    expect(text()).not.toContain('New transaction')
  })
})

import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, setupApp, submit, TODAY, type } from './testing'

setupApp()

const stored = (): Habit => JSON.parse(localStorage.getItem(STORAGE_KEY)!)[0]
const page = () => document.querySelector('#habit-detail-title')?.textContent ?? null
const dialog = () => document.querySelector('dialog')

// TODAY is Monday 15 August 2022; the habit started on 8 August.
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  localStorage.setItem(STORAGE_KEY, JSON.stringify([
    { id: 'h0', name: 'Read', category: 'General', createdAt: '2022-08-08T08:00:00.000Z', days: [], unit: 'pages', target: 20, log: { [TODAY]: 12 } },
  ]))
})

const PLACES = [
  { place: 'Week', go: () => click(buttonNamed('Week')), cell: '.week' },
  { place: 'Month’s day editor', go: () => click(buttonNamed('Month')), cell: '.day-editor' },
  { place: 'the habit’s history', go: () => click($('.habit__name')), cell: '.history' },
]

describe.each(PLACES)('amounts on phones in $place', ({ go, cell }) => {
  const button = () => $<HTMLButtonElement>(`${cell} [aria-label^="Read, Monday 15 August (pages)"]`)
  const open = () => {
    renderApp()
    go()
    click(button())
  }

  it('opens the amount dialog from a cell that names its amount, and stays in the view', () => {
    open()
    expect(button().tagName).toBe('BUTTON')
    expect(button().textContent).toBe('12')
    expect(button().getAttribute('aria-label')).toBe('Read, Monday 15 August (pages), 12')
    expect(document.querySelector(`${cell} input.week-cell__input`)).toBeNull()
    expect(document.getElementById(dialog()!.getAttribute('aria-labelledby')!)!.textContent).toBe('Read')
    const field = $<HTMLInputElement>('dialog input')
    expect(field.labels![0]!.textContent).toBe('pages, Monday 15 August')
    expect(field.value).toBe('12')
    expect(document.activeElement).toBe(field)
    const before = page()
    click($('dialog form'))
    expect(dialog()).not.toBeNull()
    expect(page()).toBe(before)
  })

  it('saves with the tick, clears when emptied, and hands focus back to the cell', () => {
    open()
    type($<HTMLInputElement>('dialog input'), '20')
    click(buttonNamed('Save'))
    expect(dialog()).toBeNull()
    expect(stored().log).toEqual({ [TODAY]: 20 })
    expect(document.activeElement).toBe(button())

    click(button())
    type($<HTMLInputElement>('dialog input'), '')
    submit($<HTMLFormElement>('dialog form'))
    expect(stored().log).toEqual({})
    expect(button().textContent).toBe('0')
    expect(button().getAttribute('aria-label')).toBe('Read, Monday 15 August (pages), 0')
  })

  it('keeps the saved amount on the cross, Escape and a number it cannot read', () => {
    open()
    type($<HTMLInputElement>('dialog input'), 'lots')
    submit($<HTMLFormElement>('dialog form'))
    expect($('dialog [role="alert"]').textContent).toBe('Use a number from 0.01 to 999,999.')
    click(buttonNamed('Cancel'))
    expect(dialog()).toBeNull()

    click(button())
    type($<HTMLInputElement>('dialog input'), '9')
    // jsdom does not turn Escape into the dialog's close event.
    act(() => { dialog()!.dispatchEvent(new Event('close')) })
    expect(dialog()).toBeNull()
    expect(stored().log).toEqual({ [TODAY]: 12 })
    expect(document.activeElement).toBe(button())
  })
})

it('shortens a long amount in its phone cell, and names and edits it in full', () => {
  const [habit] = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...habit, log: { [TODAY]: 12500 } }]))
  renderApp()
  click(buttonNamed('Week'))
  const cell = $('.week [aria-label="Read, Monday 15 August (pages), 12500"]')
  expect(cell.textContent).toBe('12.5k')
  expect(cell.hasAttribute('data-long')).toBe(true)
  click(cell)
  expect($<HTMLInputElement>('dialog input').value).toBe('12500')
})

it('draws a dash on a day not scheduled, without naming it a 0', () => {
  const [habit] = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...habit, days: [2], log: {} }]))
  renderApp()
  click(buttonNamed('Week'))
  expect($('.week [aria-label="Read, Monday 15 August (pages) not scheduled"]').textContent).toBe('–')
})

describe('turning the phone', () => {
  let narrow = true
  const listeners = new Set<() => void>()
  const turn = (phone: boolean) => act(() => {
    narrow = phone
    for (const listener of listeners) listener()
  })
  beforeEach(() => {
    narrow = true
    listeners.clear()
    vi.stubGlobal('matchMedia', () => ({
      get matches() { return narrow },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }))
  })

  it('keeps an open dialog and its draft', () => {
    renderApp()
    click(buttonNamed('Week'))
    click($('.week [aria-label="Read, Monday 15 August (pages), 12"]'))
    type($<HTMLInputElement>('dialog input'), '15')
    turn(false)
    expect($<HTMLInputElement>('dialog input').value).toBe('15')
    click(buttonNamed('Save'))
    expect(stored().log).toEqual({ [TODAY]: 15 })
    expect($<HTMLInputElement>('.week input[aria-label="Read, Monday 15 August (pages)"]').value).toBe('15')
  })

  it('drops an error left by typing in place once the dialog opens', () => {
    narrow = false
    renderApp()
    click(buttonNamed('Week'))
    const input = $<HTMLInputElement>('.week input[aria-label="Read, Monday 15 August (pages)"]')
    type(input, 'lots')
    act(() => { input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })) })
    expect(document.querySelector('#week-error')).not.toBeNull()
    turn(true)
    click($('.week [aria-label="Read, Monday 15 August (pages), 12"]'))
    expect(document.querySelector('#week-error')).toBeNull()
  })
})

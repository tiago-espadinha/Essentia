import { act } from 'react'
import { setLocale } from '@essentia/ui'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, todayIso } from '../domain/tasks'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, click, listNamed, openTask, renderApp, searchField, setupApp, taskTexts, type } from './testing'

setupApp()
afterEach(() => act(() => setLocale('en-GB')))

let wide = true
const listeners = new Set<() => void>()
beforeEach(() => {
  wide = true
  listeners.clear()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return query.includes('1280px') && wide },
    addEventListener: (_: string, listener: () => void) => { if (query.includes('1280px')) listeners.add(listener) },
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
})

type Stored = { text: string; due: string; priority: string; steps?: { text: string; done: boolean }[] }
const stored = (name: string) => (JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Stored[]).find((task) => task.text === name)!
const panel = () => document.querySelector<HTMLElement>('.panel')
const nameField = () => $<HTMLTextAreaElement>('.panel__text')
const row = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.task__name')].find((button) => button.textContent === name)!

function typeName(value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  act(() => {
    nameField().focus()
    set.call(nameField(), value)
    nameField().dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  })
}

function key(target: HTMLElement, name: string) {
  act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })) })
}

const focus = (element: HTMLElement) => act(() => element.focus())
const blur = (element: HTMLElement) => act(() => element.blur())

/** Two tasks due today, listed newest first, with the named one open. */
function open(name: string) {
  renderApp()
  addTask('Second')
  addTask('First')
  openTask(name)
}

describe('the task panel', () => {
  it('opens beside the list, marks the row and swaps to another', () => {
    open('First')
    expect(document.querySelector('dialog')).toBeNull()
    expect(panel()?.getAttribute('aria-label')).toBe('First')
    expect(row('First').getAttribute('aria-current')).toBe('true')
    expect(row('First').hasAttribute('aria-haspopup')).toBe(false)
    openTask('Second')
    expect(panel()?.getAttribute('aria-label')).toBe('Second')
    expect(row('First').hasAttribute('aria-current')).toBe(false)
  })

  it('writes the name once, on leaving the field, and not at all untouched', () => {
    open('First')
    const spy = vi.spyOn(Storage.prototype, 'setItem')
    focus(nameField())
    blur(nameField())
    expect(spy.mock.calls.filter(([name]) => name === STORAGE_KEY)).toHaveLength(0)
    typeName('Fir')
    typeName('Firstly')
    expect(spy.mock.calls.filter(([name]) => name === STORAGE_KEY)).toHaveLength(0)
    key(nameField(), 'Enter')
    blur(nameField())
    expect(spy.mock.calls.filter(([name]) => name === STORAGE_KEY)).toHaveLength(1)
    expect(taskTexts()).toContain('Firstly')
  })

  it('restores on Escape, then closes and returns focus to the row', () => {
    open('First')
    typeName('Changed')
    key(nameField(), 'Escape')
    expect(nameField().value).toBe('First')
    expect(panel()).not.toBeNull()
    key(nameField(), 'Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(row('First'))
  })

  it('returns focus to the row on Close', () => {
    open('Second')
    const close = $<HTMLButtonElement>('.panel__close')
    focus(close)
    click(close)
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(row('Second'))
  })

  it('refuses a blank name and keeps the saved one', () => {
    open('First')
    typeName('  ')
    blur(nameField())
    expect(nameField().value).toBe('First')
    expect($('.panel .field-error').textContent).toBe('A task needs some text.')
    expect(stored('First')).toBeDefined()
  })

  it('saves picks and ticks at once, and Add a step on leaving it', () => {
    open('First')
    const priority = $<HTMLSelectElement>('.panel select')
    act(() => {
      priority.value = 'high'
      priority.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(stored('First').priority).toBe('high')
    const add = $<HTMLInputElement>('.panel .steps__add input')
    focus(add)
    type(add, 'Pack')
    expect(stored('First').steps).toBeUndefined()
    blur(add)
    expect(stored('First').steps).toMatchObject([{ text: 'Pack', done: false }])
    click($<HTMLInputElement>('.panel .steps__item input[type="checkbox"]'))
    expect(stored('First').steps?.[0].done).toBe(true)
    const step = $<HTMLInputElement>('.panel .steps__text')
    focus(step)
    type(step, '')
    blur(step)
    expect(step.value).toBe('Pack')
  })

  it('saves typed text to its own task when another row opens', () => {
    open('First')
    typeName('Renamed')
    openTask('Second')
    expect(stored('Renamed')).toBeDefined()
    expect(stored('Second')).toBeDefined()
  })

  it('moves to tomorrow, says so and focuses the next row', () => {
    open('First')
    const move = buttonNamed('Move to tomorrow')
    focus(move)
    click(move)
    expect(stored('First').due).toBe(addDays(todayIso(), 1))
    expect(panel()).toBeNull()
    expect($('.acta-added').textContent).toBe('Moved to tomorrow.')
    expect(document.activeElement?.closest('.task')?.textContent).toContain('Second')
  })

  it('focuses the next row after Delete', () => {
    open('First')
    const remove = buttonNamed('Delete')
    focus(remove)
    click(remove)
    expect(panel()).toBeNull()
    expect(taskTexts()).toEqual(['Second'])
    expect(document.activeElement?.closest('.task')?.textContent).toContain('Second')
  })

  it('closes when a filter hides the task, leaving focus where it is', () => {
    open('First')
    focus(searchField())
    type(searchField(), 'Sec')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(searchField())
  })

  const note = () => $('.acta-added').textContent
  const pickDay = (due: string) => {
    act(() => { dateField().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })) })
    type(dateField(), due)
  }

  it('says which list a new date sent the task to, and reads the same words again for the next one', () => {
    open('First')
    pickDay(addDays(todayIso(), 30))
    expect(panel()).toBeNull()
    expect(note()).toBe('Moved to Upcoming.')
    const first = $('.acta-added span')
    openTask('Second')
    pickDay(addDays(todayIso(), 30))
    expect(note()).toBe('Moved to Upcoming.')
    expect($('.acta-added span')).not.toBe(first)
  })

  it('says a filter hides the renamed task, until the filter is cleared', () => {
    open('First')
    type(searchField(), 'Fir')
    typeName('Renamed')
    key(nameField(), 'Enter')
    expect(panel()).toBeNull()
    expect(note()).toBe('Saved, but the filter hides it.')
    type(searchField(), '')
    expect(note()).toBe('')
  })

  it('says a task in Upcoming went before the week on show', () => {
    open('First')
    pickDay(addDays(todayIso(), 30))
    click(listNamed('Upcoming'))
    click($('button[title="Later week"]'))
    openTask('First')
    pickDay(addDays(todayIso(), 1))
    expect(panel()).toBeNull()
    expect(note()).toBe('Moved to an earlier week.')
  })

  it('says nothing when the task stays in the view', () => {
    open('First')
    pickDay(addDays(todayIso(), -2))
    type($<HTMLInputElement>('.panel input[list]'), 'Work')
    blur($('.panel input[list]'))
    expect(panel()).not.toBeNull()
    expect(note()).toBe('')
  })

  it('says where a typed date still pending went when another row opens, in Portuguese', () => {
    act(() => setLocale('pt-PT'))
    open('First')
    focus(dateField())
    key(dateField(), '2')
    type(dateField(), addDays(todayIso(), 30))
    openTask('Second')
    expect(panel()?.getAttribute('aria-label')).toBe('Second')
    expect(note()).toBe('Passou para Próximas.')
  })

  it('shows a change from elsewhere without overwriting the text being typed', () => {
    open('First')
    typeName('Mine')
    const tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Stored[]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.map((task) => ({ ...task, text: `${task.text} there`, priority: 'low' }))))
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY })) })
    expect(nameField().value).toBe('Mine')
    expect($<HTMLSelectElement>('.panel select').value).toBe('low')
    blur(nameField())
    expect(stored('Mine').priority).toBe('low')
  })

  it('keeps typed text when the window narrows and the dialog takes over', () => {
    open('First')
    typeName('Kept')
    wide = false
    act(() => listeners.forEach((listener) => listener()))
    expect(panel()).toBeNull()
    expect($<HTMLInputElement>('dialog form.editor input').value).toBe('Kept')
    expect(stored('Kept')).toBeDefined()
  })

  const dateField = () => $<HTMLInputElement>('.panel input[type="date"]')
  const timeField = () => $<HTMLInputElement>('.panel input[type="time"]')
  const incomplete = (input: HTMLInputElement) => Object.defineProperty(input, 'validity', { configurable: true, get: () => ({ badInput: true }) })

  it('saves a picked day at once, and a typed one on Enter or on leaving the field', () => {
    open('First')
    const [picked, typed, left] = [addDays(todayIso(), -2), addDays(todayIso(), -3), addDays(todayIso(), -4)]
    act(() => { dateField().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })) })
    type(dateField(), picked)
    expect(stored('First').due).toBe(picked)
    openTask('Second')
    focus(dateField())
    key(dateField(), '1')
    type(dateField(), typed)
    expect(stored('Second').due).toBe(todayIso())
    key(dateField(), 'Enter')
    expect(stored('Second').due).toBe(typed)
    key(dateField(), '2')
    type(dateField(), left)
    expect(stored('Second').due).toBe(typed)
    blur(dateField())
    expect(stored('Second').due).toBe(left)
  })

  it('restores a typed day on Escape without closing', () => {
    open('First')
    focus(dateField())
    key(dateField(), '1')
    type(dateField(), addDays(todayIso(), 3))
    key(dateField(), 'Escape')
    expect(dateField().value).toBe(todayIso())
    blur(dateField())
    expect(panel()).not.toBeNull()
    expect(stored('First').due).toBe(todayIso())
  })

  it('keeps the saved day and time through a partial entry', () => {
    open('First')
    type(timeField(), '09:30')
    focus(dateField())
    key(dateField(), '1')
    incomplete(dateField())
    // A half-typed day reads as empty, which also clears the time in the field.
    type(dateField(), '')
    blur(dateField())
    expect(stored('First')).toMatchObject({ due: todayIso(), time: '09:30' })
    expect(dateField().value).toBe(todayIso())
    expect($('.panel .field-error').textContent).toBe('Enter a full date, or clear it.')
  })

  it('refuses a partial time and keeps the saved one', () => {
    open('First')
    type(timeField(), '09:30')
    focus(timeField())
    key(timeField(), '1')
    incomplete(timeField())
    type(timeField(), '')
    blur(timeField())
    expect(stored('First')).toMatchObject({ time: '09:30' })
    expect($('.panel .field-error').textContent).toBe('Enter a full time, or clear it.')
  })

  it('saves a picked category at once and a typed one on leaving', () => {
    open('First')
    const category = () => $<HTMLInputElement>('.panel input[list]')
    focus(category())
    type(category(), 'Work')
    expect(stored('First')).toMatchObject({ category: 'General' })
    blur(category())
    expect(stored('First')).toMatchObject({ category: 'Work' })
    openTask('Second')
    // A suggestion arrives without an input type of its own.
    type(category(), 'Work')
    expect(stored('Second')).toMatchObject({ category: 'Work' })
  })

  it('restores an edited Category on Escape, then closes the panel on the next Escape', () => {
    open('First')
    const category = () => $<HTMLInputElement>('.panel input[list]')
    focus(category())
    type(category(), 'Work')
    key(category(), 'Escape')
    expect(category().value).toBe('General')
    expect(panel()).not.toBeNull()
    expect(stored('First')).toMatchObject({ category: 'General' })
    key(category(), 'Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(row('First'))
  })

  it('adds the text left in Add a step when the panel closes', () => {
    open('First')
    const add = $<HTMLInputElement>('.panel .steps__add input')
    focus(add)
    type(add, 'Pack')
    openTask('Second')
    expect(stored('First').steps).toMatchObject([{ text: 'Pack' }])
    expect(stored('Second').steps).toBeUndefined()
  })

  it('moves to the next row when tabbing on is what takes the task out of the view', () => {
    open('First')
    focus(dateField())
    key(dateField(), '1')
    type(dateField(), addDays(todayIso(), 3))
    focus($<HTMLSelectElement>('.panel select'))
    expect(panel()).toBeNull()
    expect(document.activeElement?.closest('.task')?.textContent).toContain('Second')
  })

  it('focuses the row when a press on its empty part opens it, so Escape closes', () => {
    renderApp()
    addTask('Plan')
    click($('.task'))
    expect(document.activeElement).toBe(row('Plan'))
  })
})

describe('opening by keyboard', () => {
  // Enter and Space on a button arrive as a click that counts no presses.
  const byKeyboard = (name: string) => { focus(row(name)); click(row(name)) }
  const byMouse = (element: HTMLElement) => act(() => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) })

  function listed() {
    renderApp()
    addTask('Second')
    addTask('First')
  }

  it('moves focus into the panel, for the first open and for a swap', () => {
    listed()
    byKeyboard('First')
    expect(document.activeElement).toBe(panel())
    byKeyboard('Second')
    expect(document.activeElement).toBe(panel())
    expect(panel()?.getAttribute('aria-label')).toBe('Second')
  })

  it('moves focus back into the panel of a row that is already open', () => {
    listed()
    byKeyboard('First')
    byKeyboard('First')
    expect(document.activeElement).toBe(panel())
  })

  it('leaves focus on the row after a mouse press, on the name or beside it', () => {
    listed()
    byMouse(row('First'))
    expect(document.activeElement).toBe(row('First'))
    byMouse(row('Second').closest('li')!)
    expect(document.activeElement).toBe(row('Second'))
  })

  it('returns focus to the row on Escape and on Close', () => {
    listed()
    byKeyboard('First')
    key(panel()!, 'Escape')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(row('First'))
    byKeyboard('First')
    click($('.panel__close'))
    expect(document.activeElement).toBe(row('First'))
  })
})

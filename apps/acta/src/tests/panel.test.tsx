import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, todayIso } from '../domain/tasks'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, click, openTask, renderApp, searchField, setupApp, taskTexts, type } from './testing'

setupApp()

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
})

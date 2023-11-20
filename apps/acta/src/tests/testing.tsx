// Minimal render helpers on react-dom, matching the suite's other tests.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true
}

let container: HTMLElement
let root: Root | null = null

export function setupApp() {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
}

export function renderApp(): HTMLElement {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  act(() => root!.render(<App />))
  return container
}

export function unmount() {
  if (!root) return
  act(() => root!.unmount())
  container.remove()
  root = null
}

export function $<T extends Element = HTMLElement>(selector: string): T {
  const element = container.querySelector<T>(selector)
  if (!element) throw new Error(`No element matches ${selector}`)
  return element
}

export function buttonNamed(name: string | RegExp): HTMLButtonElement {
  const match = [...container.querySelectorAll('button')].find((button) =>
    typeof name === 'string' ? button.textContent?.trim() === name : name.test(button.textContent ?? ''),
  )
  if (!match) throw new Error(`No button named ${name}`)
  return match
}

export function type(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setValue.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export function submit(form: HTMLFormElement) {
  act(() => form.requestSubmit())
}

export function click(element: HTMLElement) {
  act(() => element.click())
}

/** Opens a task's dialog from its row, by its name. */
export function openTask(name: string) {
  const match = [...container.querySelectorAll<HTMLButtonElement>('.task__name')].find((button) => button.textContent === name)
  if (!match) throw new Error(`No task named ${name}`)
  click(match)
}

/** Deletes a task from its dialog, as a row offers no Delete of its own. */
export function deleteTask(name: string) {
  openTask(name)
  const remove = [...container.querySelectorAll<HTMLButtonElement>('dialog button')].find((button) => button.textContent === 'Delete')!
  click(remove)
}

export function taskTexts(): string[] {
  return [...container.querySelectorAll('.task__text')].map((element) => element.textContent ?? '')
}

export function addTask(text: string) {
  type($<HTMLInputElement>('#add-task'), text)
  submit($<HTMLFormElement>('form.add'))
}

function rowNamed(selector: string, label: string, name: string): HTMLButtonElement {
  const match = [...container.querySelectorAll<HTMLButtonElement>(selector)].find(
    (row) => (label ? row.querySelector(label) : row)?.textContent === name,
  )
  if (!match) throw new Error(`No row named ${name}`)
  return match
}

/** A header view tab (Today, Upcoming, Someday, Done). */
export const listNamed = (name: string) => rowNamed('.ui-view-tab', '', name)

/** A sidebar category row, which filters the list. */
export const categoryNamed = (name: string) => rowNamed('.ui-desk__filters .category-list__row', '.category-list__name', name)

/** A sidebar priority chip, read as "High, 3". */
export const priorityNamed = (name: string) => {
  const chip = [...container.querySelectorAll<HTMLButtonElement>('.ui-desk__filters .priority-list button')]
    .find((button) => button.textContent?.startsWith(`${name}, `))
  if (!chip) throw new Error(`No priority chip named ${name}`)
  return chip
}

/** The sidebar's search field. */
export const searchField = () => $<HTMLInputElement>('#task-search')

/** The undo notice; other status regions (added to, category moves) sit beside it. */
export const undoText = () => $('.undo').textContent

/** One of the task dialog's Due buttons. */
export function dueChoice(name: string): HTMLButtonElement {
  const match = [...container.querySelectorAll<HTMLButtonElement>('form.editor .choices__due button')]
    .find((button) => button.textContent === name)
  if (!match) throw new Error(`No due choice named ${name}`)
  return match
}

/** The names of the pressed Due buttons; the form keeps it at one. */
export const pressedDue = () =>
  [...container.querySelectorAll('form.editor .choices__due [aria-pressed="true"]')].map((button) => button.textContent)

/** The task dialog's date field, opening it with Pick a day when it is closed. */
export function dialogDate(): HTMLInputElement {
  if (!container.querySelector('form.editor input[type="date"]')) click(container.querySelector<HTMLElement>('form.editor .choices__due button:last-child')!)
  return $<HTMLInputElement>('form.editor input[type="date"]')
}

/** The level chosen in the task dialog's priority switch. */
export const dialogPriority = () => $<HTMLInputElement>('form.editor input[type="radio"]:checked').value

export const chooseDialogPriority = (level: string) => click($(`form.editor input[type="radio"][value="${level}"]`))

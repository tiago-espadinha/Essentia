// Minimal render helpers on react-dom, matching the suite's other tests.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, vi } from 'vitest'
import App from '../App'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

// jsdom has <dialog> without its methods; the browser's focus trap and Esc are not emulated.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true
}

export const TODAY_DATE = new Date(2022, 7, 15, 9, 30)
export const TODAY = '2022-08-15'

let container: HTMLElement
let root: Root | null = null

export function setupApp() {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = 'en-GB'
    // Monday 15 August 2022, mid-morning; only Date is faked, so timers still run.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TODAY_DATE)
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => {
    unmount()
    vi.useRealTimers()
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

export function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

/** Opens a drawn select's tray and picks the option with that text. */
export function pick(trigger: HTMLElement, label: string) {
  act(() => trigger.click())
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent === label)
  if (!option) throw new Error(`No option named ${label}`)
  act(() => option.click())
}

/** The option texts of a drawn select, read by opening its tray and closing it again. */
export function optionsOf(trigger: HTMLElement): string[] {
  act(() => trigger.click())
  const texts = [...document.querySelectorAll<HTMLElement>('[role="option"]')].map((item) => item.textContent ?? '')
  act(() => trigger.click())
  return texts
}

export function submit(form: HTMLFormElement) {
  act(() => form.requestSubmit())
}

export function click(element: HTMLElement) {
  act(() => element.click())
}

export function habitNames(): string[] {
  return [...container.querySelectorAll('.habit__name')].map((element) => element.textContent ?? '')
}

/** Opens a habit's stats from its name on Today. */
export function openStats(name: string) {
  const button = [...container.querySelectorAll<HTMLButtonElement>('.habit__name')].find((item) => item.textContent === name)
  if (!button) throw new Error(`No row named ${name}`)
  click(button)
}

/** Opens a habit's edit dialog from its page. */
export function editHabit(name: string, label = 'Edit habit') {
  openStats(name)
  click(buttonNamed(label))
}

/** Deletes a habit from its page, which goes back to Today. */
export function deleteHabit(name: string, label = 'Delete') {
  openStats(name)
  click(buttonNamed(label))
}

/** Opens the New habit dialog from the header button. */
export function openNewHabit() {
  click($('#new-habit'))
}

/** Names a habit in the New habit dialog, opening it first unless it is open, and saves it. */
export function addHabit(name: string) {
  if (!container.querySelector('#add-habit')) openNewHabit()
  type($<HTMLInputElement>('#add-habit'), name)
  submit($<HTMLFormElement>('dialog form'))
}

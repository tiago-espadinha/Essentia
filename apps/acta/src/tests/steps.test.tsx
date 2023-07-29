import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { setLocale } from '@essentia/ui'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, click, renderApp, setupApp, submit, type, unmount } from './testing'

setupApp()
afterEach(() => act(() => setLocale('en-GB')))

type Stored = { text: string; steps?: { id: string; text: string; done: boolean }[] }
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Stored[]
const addField = () => $<HTMLInputElement>('form.editor .steps__add input')
const stepFields = () => [...document.querySelectorAll<HTMLInputElement>('form.editor .steps__text')]
const stepTexts = () => stepFields().map((field) => field.value)
const stepNamed = (label: string) => stepFields().find((field) => field.getAttribute('aria-label') === label)!
const announcement = () => document.querySelector('form.editor [aria-live]')?.textContent
const rowSteps = () => document.querySelector('.task__steps')

function key(target: HTMLElement, name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
  act(() => { target.dispatchEvent(event) })
  return event
}

/** Types a step and presses Enter, as a keyboard user adds one. */
function addStep(text: string) {
  type(addField(), text)
  key(addField(), 'Enter')
}

function editWithSteps(task: string, ...steps: string[]) {
  addTask(task)
  click(buttonNamed(`Edit “${task}”`))
  for (const step of steps) addStep(step)
}

const save = () => click(buttonNamed('Save'))

describe('steps in the task dialog', () => {
  it('adds steps with Enter, keeping focus in the field, and saves them with a new task', () => {
    renderApp()
    click($('#new-task'))
    type($<HTMLInputElement>('form.editor input'), 'File taxes')
    addField().focus()
    addStep('Gather receipts')
    expect(document.activeElement).toBe(addField())
    expect(addField().value).toBe('')
    expect(announcement()).toBe('Added step 1.')
    addStep('Fill the form')
    // Enter on a blank field adds nothing and does not save the dialog.
    key(addField(), 'Enter')
    expect(document.querySelector('form.editor')).not.toBeNull()
    expect(stepTexts()).toEqual(['Gather receipts', 'Fill the form'])

    submit($<HTMLFormElement>('form.editor'))
    expect(stored()[0]).toMatchObject({ text: 'File taxes', steps: [{ text: 'Gather receipts', done: false }, { text: 'Fill the form', done: false }] })
    expect(rowSteps()?.textContent).toBe('0/20 of 2 steps done')
    expect(rowSteps()?.querySelector('[aria-hidden="true"]')?.textContent).toBe('0/2')
  })

  it('ticks and renames steps, shows done out of all on the row, and keeps them after reload', () => {
    renderApp()
    editWithSteps('Move house', 'Pack', 'Book van', 'Clean')
    click($<HTMLInputElement>('form.editor .steps__item input[type="checkbox"]'))
    type(stepNamed('Step 2'), 'Book a van')
    save()
    expect(rowSteps()?.querySelector('[aria-hidden="true"]')?.textContent).toBe('1/3')
    expect(rowSteps()?.querySelector('.visually-hidden')?.textContent).toBe('1 of 3 steps done')

    unmount()
    renderApp()
    expect(stored()[0].steps?.map(({ text, done }) => ({ text, done }))).toEqual([
      { text: 'Pack', done: true }, { text: 'Book a van', done: false }, { text: 'Clean', done: false },
    ])
    click(buttonNamed('Edit “Move house”'))
    expect(stepTexts()).toEqual(['Pack', 'Book a van', 'Clean'])
    expect(document.querySelector<HTMLInputElement>('form.editor .steps__item input[type="checkbox"]')?.checked).toBe(true)
  })

  it('moves a step with Alt+Arrow, focus following it, and does nothing past either end', () => {
    renderApp()
    editWithSteps('Plan trip', 'Book flights', 'Book hotel', 'Pack')
    const flights = stepNamed('Step 1')
    flights.focus()
    const moved = key(flights, 'ArrowDown', { altKey: true })
    expect(moved.defaultPrevented).toBe(true)
    expect(stepTexts()).toEqual(['Book hotel', 'Book flights', 'Pack'])
    expect(document.activeElement).toBe(stepNamed('Step 2'))
    expect((document.activeElement as HTMLInputElement).value).toBe('Book flights')
    expect(announcement()).toBe('Moved to step 2 of 3.')

    key(document.activeElement as HTMLElement, 'ArrowUp', { altKey: true })
    key(document.activeElement as HTMLElement, 'ArrowUp', { altKey: true })
    expect(stepTexts()).toEqual(['Book flights', 'Book hotel', 'Pack'])
    expect(document.activeElement).toBe(stepNamed('Step 1'))
    // Plain arrows stay with the text field.
    expect(key(stepNamed('Step 1'), 'ArrowDown').defaultPrevented).toBe(false)
  })

  it('moves a step with its buttons, keeping focus on the button until it reaches an end', () => {
    renderApp()
    editWithSteps('Plan trip', 'Book flights', 'Book hotel', 'Pack')
    expect(buttonNamed('Move step 1 up').disabled).toBe(true)
    expect(buttonNamed('Move step 3 down').disabled).toBe(true)

    click(buttonNamed('Move step 3 up'))
    expect(stepTexts()).toEqual(['Book flights', 'Pack', 'Book hotel'])
    expect(document.activeElement).toBe(buttonNamed('Move step 2 up'))
    click(buttonNamed('Move step 2 up'))
    expect(stepTexts()).toEqual(['Pack', 'Book flights', 'Book hotel'])
    // Move up is unavailable at the top, so focus goes to the step's own field.
    expect(document.activeElement).toBe(stepNamed('Step 1'))
  })

  it('deletes a step, sending focus to the next, then the previous, then the Add a step field', () => {
    renderApp()
    editWithSteps('Errands', 'Bank', 'Post office', 'Shop')
    click(buttonNamed('Delete step 2'))
    expect(stepTexts()).toEqual(['Bank', 'Shop'])
    expect(document.activeElement).toBe(stepNamed('Step 2'))
    expect(announcement()).toBe('Step deleted. 2 left.')
    click(buttonNamed('Delete step 2'))
    expect(document.activeElement).toBe(stepNamed('Step 1'))
    click(buttonNamed('Delete step 1'))
    expect(stepFields()).toHaveLength(0)
    expect(document.activeElement).toBe(addField())

    save()
    expect(stored()[0]).not.toHaveProperty('steps')
    expect(rowSteps()).toBeNull()
  })

  it('goes on to Add a step on Enter in a step, and drops a step left blank on save', () => {
    renderApp()
    editWithSteps('Write report', 'Outline', 'Draft')
    key(stepNamed('Step 1'), 'Enter')
    expect(document.activeElement).toBe(addField())
    expect(document.querySelector('form.editor')).not.toBeNull()
    type(stepNamed('Step 1'), '   ')
    save()
    expect(stored()[0].steps?.map((step) => step.text)).toEqual(['Draft'])
    expect(rowSteps()?.querySelector('[aria-hidden="true"]')?.textContent).toBe('0/1')
  })

  it('keeps a step typed but not yet added when the dialog is saved', () => {
    renderApp()
    editWithSteps('Shop', 'Bread')
    type(addField(), '  Milk ')
    save()
    expect(stored()[0].steps?.map((step) => step.text)).toEqual(['Bread', 'Milk'])
  })

  it('discards step edits on Cancel', () => {
    renderApp()
    editWithSteps('Garden', 'Mow')
    save()
    click(buttonNamed('Edit “Garden”'))
    addStep('Weed')
    click(buttonNamed('Delete step 1'))
    click(buttonNamed('Cancel'))
    expect(stored()[0].steps?.map((step) => step.text)).toEqual(['Mow'])
  })

  it('keeps the steps when the task is ticked done, and brings them back with Undo after a delete', () => {
    renderApp()
    editWithSteps('Taxes', 'Gather', 'File')
    save()
    const steps = [{ text: 'Gather', done: false }, { text: 'File', done: false }]
    click(buttonNamed('Delete “Taxes”'))
    expect(stored()).toEqual([])
    click(buttonNamed('Undo'))
    expect(stored()[0]).toMatchObject({ text: 'Taxes', steps })

    click($<HTMLInputElement>('.task input[type="checkbox"]'))
    expect(stored()[0]).toMatchObject({ text: 'Taxes', completed: true, steps })
  })

  it('shows nothing extra on a task without steps', () => {
    renderApp()
    addTask('Call mum')
    expect(rowSteps()).toBeNull()
    expect(stored()[0]).not.toHaveProperty('steps')
  })

  it('stops at the most steps a task can hold, and says so', () => {
    // Fifty steps are stored rather than typed in one by one: each Enter re-renders the whole
    // dialog, which made this the slowest test here and the first to time out on a busy machine.
    renderApp()
    addTask('Big job')
    const [task] = stored()
    const steps = Array.from({ length: 50 }, (_, index) => ({ id: `s${index + 1}`, text: `Step ${index + 1}`, done: false }))
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...task, steps }]))
    unmount()
    renderApp()
    click(buttonNamed('Edit “Big job”'))
    addStep('One more')
    expect(stepFields()).toHaveLength(50)
    expect($('form.editor .steps .field-error').textContent).toBe('A task holds up to 50 steps.')
    expect(addField().getAttribute('aria-invalid')).toBe('true')
    click(buttonNamed('Delete step 50'))
    expect(document.querySelector('form.editor .steps .field-error')).toBeNull()
  })

  it('names the steps and their controls in Portuguese', () => {
    renderApp()
    act(() => setLocale('pt-PT'))
    addTask('Mudar de casa')
    click(buttonNamed('Editar “Mudar de casa”'))
    addStep('Empacotar')
    expect($('form.editor .steps legend').textContent).toBe('Passos')
    expect(addField().getAttribute('aria-label')).toBe('Adicionar um passo')
    expect(stepFields()[0].getAttribute('aria-label')).toBe('Passo 1')
    expect(buttonNamed('Eliminar o passo 1')).toBeTruthy()
    click(buttonNamed('Guardar'))
    expect(rowSteps()?.querySelector('.visually-hidden')?.textContent).toBe('0 de 1 passos concluídos')
  })
})

import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '@essentia/ui'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, click, listNamed, renderApp, setupApp, submit, taskTexts, type, unmount } from './testing'

setupApp()

// A fixed clock late in the day, so a time already past today still reads as due, not overdue.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2023, 6, 8, 23))
})
afterEach(() => {
  vi.useRealTimers()
  act(() => setLocale('en-GB'))
})

const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { text: string; due: string; time?: string }[]
const addDue = () => $<HTMLInputElement>('#add-due-date')
const addTime = () => $<HTMLInputElement>('#add-due-date-time')
const toggle = () => $<HTMLButtonElement>('.add__due-toggle')
const editorDue = () => $<HTMLInputElement>('form.editor input[type="date"]')
const editorTime = () => $<HTMLInputElement>('form.editor input[type="time"]')
/** Each row's time, or null; the day may be hidden (Today), so the time is found by its datetime. */
const rowTimes = () =>
  [...document.querySelectorAll('.task')].map((row) => row.querySelector('.task__due time[datetime*="T"]')?.textContent ?? null)

/** jsdom cannot hold a half-typed time, so the field reports one the way a browser does. */
function makePartial(input: HTMLInputElement) {
  Object.defineProperty(input, 'validity', { configurable: true, value: { badInput: true } })
}

function reload() {
  unmount()
  renderApp()
}

describe('a time while adding a task', () => {
  it('offers a time only once there is a day, and saves it with the task', () => {
    renderApp()
    click(listNamed('Someday'))
    click(buttonNamed('Add due date'))
    expect(document.querySelector('#add-due-date-time')).toBeNull()

    type(addDue(), '2023-07-10')
    expect(document.querySelector('label[for="add-due-date-time"]')?.textContent).toBe('Time')
    type(addTime(), '14:30')
    expect(toggle().textContent).toBe('Due 10 Jul 14:30')
    addTask('Dentist')

    expect(stored()).toEqual([expect.objectContaining({ text: 'Dentist', due: '2023-07-10', time: '14:30' })])
    // The form starts over: no time carries into the next task.
    expect(toggle().textContent).toBe('Add due date')
    click(listNamed('Upcoming'))
    expect($('.task__due').textContent).toBe('Due 10 Jul 14:30')
    expect($('.task time').getAttribute('datetime')).toBe('2023-07-10')
    expect($('.task__due').querySelectorAll('time')[1].getAttribute('datetime')).toBe('2023-07-10T14:30')
  })

  it('takes a time in Today without a date, on today’s day', () => {
    renderApp()
    click(buttonNamed('Add due date'))
    type(addTime(), '08:15')
    expect(toggle().textContent).toBe('Due 8 Jul 08:15')
    addTask('Run')
    expect(stored()).toMatchObject([{ due: '2023-07-08', time: '08:15' }])
  })

  it('stores no time key when none is chosen', () => {
    renderApp()
    addTask('Untimed')
    expect(stored()[0]).not.toHaveProperty('time')
    expect(rowTimes()).toEqual([null])
  })

  it('clears the time with the day, and a new day starts without one', () => {
    renderApp()
    click(listNamed('Someday'))
    click(buttonNamed('Add due date'))
    type(addDue(), '2023-07-10')
    type(addTime(), '09:00')
    click(buttonNamed('Clear date'))
    expect(document.querySelector('#add-due-date-time')).toBeNull()
    type(addDue(), '2023-07-11')
    expect(addTime().value).toBe('')
    expect(() => buttonNamed('Clear time')).toThrow()
    addTask('No time')
    expect(stored()[0]).not.toHaveProperty('time')
  })

  it('drops the time when the date is emptied in the field itself, not only by Clear date', () => {
    renderApp()
    click(listNamed('Someday'))
    click(buttonNamed('Add due date'))
    type(addDue(), '2023-07-10')
    type(addTime(), '09:00')
    type(addDue(), '')
    type(addDue(), '2023-07-11')
    expect(addTime().value).toBe('')
    addTask('Fresh day')
    expect(stored()[0]).not.toHaveProperty('time')
  })

  it('refuses a partly typed time with a message tied to the field', () => {
    renderApp()
    click(buttonNamed('Add due date'))
    makePartial(addTime())
    addTask('Half a time')

    expect(taskTexts()).toEqual([])
    expect(addTime().getAttribute('aria-invalid')).toBe('true')
    expect(addTime().getAttribute('aria-describedby')).toBe('add-due-date-time-error')
    expect($('#add-due-date-time-error').textContent).toBe('Enter a full time, or clear it.')
    expect($('#add-due-date-time-error').getAttribute('role')).toBe('alert')
    expect(document.activeElement).toBe(addTime())
    expect($<HTMLInputElement>('#add-task').value).toBe('Half a time')

    click(buttonNamed('Clear time'))
    expect(document.querySelector('#add-due-date-time-error')).toBeNull()
    expect(document.activeElement).toBe(addTime())
    Reflect.deleteProperty(addTime(), 'validity')
    submit($<HTMLFormElement>('form.add'))
    expect(taskTexts()).toEqual(['Half a time'])
    expect(stored()[0]).not.toHaveProperty('time')
  })

  it('drops a refused partial time and its message when the toggle closes', () => {
    renderApp()
    click(buttonNamed('Add due date'))
    makePartial(addTime())
    addTask('Half a time')
    click(toggle())
    click(toggle())
    expect(document.querySelector('#add-due-date-time-error')).toBeNull()
    expect(addTime().getAttribute('aria-invalid')).toBe('false')
  })
})

describe('a time in the task dialog', () => {
  it('sets, changes and clears a time, and the change survives reload', () => {
    renderApp()
    addTask('Call')
    click(buttonNamed('Edit “Call”'))
    type(editorTime(), '10:00')
    submit($<HTMLFormElement>('form.editor'))
    reload()
    expect(stored()).toMatchObject([{ due: '2023-07-08', time: '10:00' }])

    click(buttonNamed('Edit “Call”'))
    expect(editorTime().value).toBe('10:00')
    type(editorTime(), '16:45')
    submit($<HTMLFormElement>('form.editor'))
    expect(rowTimes()).toEqual(['16:45'])

    click(buttonNamed('Edit “Call”'))
    click(buttonNamed('Clear time'))
    submit($<HTMLFormElement>('form.editor'))
    reload()
    expect(stored()[0]).not.toHaveProperty('time')
    expect(rowTimes()).toEqual([null])
  })

  it('keeps the time when only the text changes, and drops it with the day', () => {
    renderApp()
    addTask('Meet')
    click(buttonNamed('Edit “Meet”'))
    type(editorTime(), '12:00')
    submit($<HTMLFormElement>('form.editor'))

    click(buttonNamed('Edit “Meet”'))
    type($<HTMLInputElement>('form.editor input'), 'Meet Ana')
    submit($<HTMLFormElement>('form.editor'))
    expect(stored()).toMatchObject([{ text: 'Meet Ana', time: '12:00' }])

    click(buttonNamed('Edit “Meet Ana”'))
    click(buttonNamed('Clear date'))
    expect(document.querySelector('form.editor input[type="time"]')).toBeNull()
    submit($<HTMLFormElement>('form.editor'))
    expect(stored()[0]).toMatchObject({ due: '' })
    expect(stored()[0]).not.toHaveProperty('time')
  })

  it('has no time field for an undated task until a day is set', () => {
    renderApp()
    click(listNamed('Someday'))
    addTask('Someday')
    click(buttonNamed('Edit “Someday”'))
    expect(document.querySelector('form.editor input[type="time"]')).toBeNull()
    type(editorDue(), '2023-07-09')
    expect(editorTime()).toBeTruthy()
  })

  it('refuses a partly typed time and keeps the editor open', () => {
    renderApp()
    addTask('Keep my time')
    click(buttonNamed('Edit “Keep my time”'))
    makePartial(editorTime())
    submit($<HTMLFormElement>('form.editor'))
    expect(document.querySelector('form.editor')).not.toBeNull()
    expect(editorTime().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(editorTime())
  })
})

describe('timed tasks in the lists', () => {
  it('lists Today as overdue, then timed by time, then untimed, and keeps that order after reload', () => {
    renderApp()
    addTask('Untimed')
    for (const [text, time] of [['Afternoon', '14:00'], ['Morning', '09:00']]) {
      click(buttonNamed('Add due date'))
      type(addTime(), time)
      addTask(text)
    }
    click(buttonNamed('Add due date'))
    type(addDue(), '2023-07-07')
    addTask('Yesterday')

    const expected = ['Yesterday', 'Morning', 'Afternoon', 'Untimed']
    expect(taskTexts()).toEqual(expected)
    // Past its time late in the day, a task due today is still due, not overdue.
    expect(document.querySelectorAll('.task__due--over')).toHaveLength(1)
    reload()
    expect(taskTexts()).toEqual(expected)
  })

  it('says the time in Portuguese', () => {
    act(() => setLocale('pt-PT'))
    renderApp()
    click(buttonNamed('Adicionar data limite'))
    expect(document.querySelector('label[for="add-due-date-time"]')?.textContent).toBe('Hora')
    type(addTime(), '07:05')
    expect(buttonNamed('Limpar hora')).toBeTruthy()
  })
})

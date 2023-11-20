import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '@essentia/ui'
import { STORAGE_KEY } from '../data/storage'
import { comingWeekday } from '../domain/tasks'
import { $, click, dialogDate, dueChoice, listNamed, openTask, pressedDue, renderApp, setupApp, submit, type } from './testing'

setupApp()

// Saturday 8 July 2023.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2023, 6, 8, 12))
})
afterEach(() => {
  vi.useRealTimers()
  act(() => setLocale('en-GB'))
})

const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { due: string; time?: string }[]
const choiceNames = () => [...document.querySelectorAll('form.editor .choices__due button')].map((button) => button.textContent)
const dateField = () => document.querySelector<HTMLInputElement>('form.editor input[type="date"]')
const timeField = () => document.querySelector<HTMLInputElement>('form.editor input[type="time"]')

function newTask() {
  click($('#new-task'))
  type($<HTMLInputElement>('form.editor input'), 'Call')
}

const create = () => submit($<HTMLFormElement>('form.editor'))

function seed(due: string) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'a', text: 'Call', completed: false, category: 'General', due }]))
  renderApp()
}

describe('the coming weekday', () => {
  it.each([
    ['2023-07-09', 'Sunday', '2023-07-14'],
    ['2023-07-10', 'Monday', '2023-07-14'],
    ['2023-07-11', 'Tuesday', '2023-07-14'],
    ['2023-07-12', 'Wednesday', '2023-07-14'],
    ['2023-07-13', 'Thursday', '2023-07-17'],
    ['2023-07-14', 'Friday', '2023-07-17'],
    ['2023-07-15', 'Saturday', '2023-07-17'],
  ])('from %s (%s) is %s', (today, _weekday, expected) => {
    expect(comingWeekday(today)).toBe(expected)
  })
})

describe('the Due choices', () => {
  it.each([
    ['Today', '2023-07-08'],
    ['Tomorrow', '2023-07-09'],
    ['Monday', '2023-07-10'],
    ['No date', ''],
  ])('%s is the one pressed and saves its day', (name, due) => {
    renderApp()
    newTask()
    expect(choiceNames()).toEqual(['Today', 'Tomorrow', 'Monday', 'No date', 'Pick a day'])
    click(dueChoice(name))
    expect(pressedDue()).toEqual([name])
    expect(dateField()).toBeNull()
    create()
    expect(stored()).toMatchObject([{ due }])
  })

  it('keeps Pick a day pressed while its field is open, even on a day with a button, and presses that one on reopening', () => {
    renderApp()
    newTask()
    type(dialogDate(), '2023-07-09')
    expect(pressedDue()).toEqual(['Pick a day'])
    create()
    click(listNamed('Upcoming'))
    openTask('Call')
    expect(pressedDue()).toEqual(['Tomorrow'])
    expect(dateField()).toBeNull()
  })

  it('shows a day with no button in the date field, and keeps the field while it is edited', () => {
    seed('2023-07-05')
    openTask('Call')
    expect(pressedDue()).toEqual(['Pick a day'])
    expect(dateField()!.value).toBe('2023-07-05')
    type(dateField()!, '2023-07-08')
    expect(pressedDue()).toEqual(['Pick a day'])
    expect(dateField()!.value).toBe('2023-07-08')
  })

  it('offers a time only with a day, keeps it across days, and No date clears it', () => {
    renderApp()
    click(listNamed('Someday'))
    newTask()
    expect(timeField()).toBeNull()
    click(dueChoice('Today'))
    type(timeField()!, '09:30')
    click(dueChoice('Tomorrow'))
    expect(timeField()!.value).toBe('09:30')
    click(dueChoice('No date'))
    expect(timeField()).toBeNull()
    click(dueChoice('Today'))
    expect(timeField()!.value).toBe('')
    create()
    expect(stored()[0]).not.toHaveProperty('time')
  })

  it('keeps the time while a date is half typed', () => {
    seed('2023-07-05')
    openTask('Call')
    type(timeField()!, '09:30')
    let partial = true
    Object.defineProperty(dateField()!, 'validity', { configurable: true, get: () => ({ badInput: partial }) })
    type(dateField()!, '')
    partial = false
    type(dateField()!, '2023-07-06')
    expect(timeField()!.value).toBe('09:30')
    create()
    expect(stored()).toMatchObject([{ due: '2023-07-06', time: '09:30' }])
  })

  it('forgets a refused half-typed date once another choice is taken', () => {
    renderApp()
    newTask()
    Object.defineProperty(dialogDate(), 'validity', { configurable: true, value: { badInput: true } })
    create()
    expect(dateField()!.getAttribute('aria-invalid')).toBe('true')
    click(dueChoice('Today'))
    create()
    expect(stored()).toMatchObject([{ due: '2023-07-08' }])
  })

  it('names the choices and the submit button in Portuguese', () => {
    renderApp()
    act(() => setLocale('pt-PT'))
    click($('#new-task'))
    expect(choiceNames()).toEqual(['Hoje', 'Amanhã', 'Segunda-feira', 'Sem data', 'Escolher dia'])
    expect($('dialog button[type="submit"]').textContent).toBe('Criar tarefa')
    expect($('form.editor label[for="new-due-time"]').textContent).toBe('Hora, se tiver')
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, listNamed, renderApp, setupApp } from './testing'

setupApp()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2023, 6, 11, 9))
})
afterEach(() => vi.useRealTimers())

function seed(tasks: { text: string; due: string; time?: string; completed?: boolean }[]) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(
      tasks.map((task, index) => ({
        id: `t${index}`,
        category: 'General',
        priority: 'none',
        completed: false,
        createdAt: '2023-07-01T00:00:00.000Z',
        ...task,
      })),
    ),
  )
}

/** Each row's due text, or null when it shows none. */
const rowDues = () =>
  [...document.querySelectorAll('.task')].map((row) => row.querySelector('.task__due')?.textContent ?? null)

describe('the due day on rows', () => {
  it('leaves it out in Today for tasks due today, keeping a time and the overdue day', () => {
    seed([
      { text: 'Late', due: '2023-07-09' },
      { text: 'Plain', due: '2023-07-11' },
      { text: 'Timed', due: '2023-07-11', time: '14:30' },
    ])
    renderApp()
    // Overdue first, then timed, then untimed.
    expect(rowDues()).toEqual(['Overdue · 9 Jul', 'Due 14:30', null])
    // The time is still announced as due, and keeps its full datetime.
    expect($('.task__due time[datetime*="T"]').getAttribute('datetime')).toBe('2023-07-11T14:30')
  })

  it('keeps it in Upcoming and Done', () => {
    seed([
      { text: 'Next', due: '2023-07-12' },
      { text: 'After the week', due: '2023-07-20' },
      { text: 'Finished', due: '2023-07-11', completed: true },
    ])
    renderApp()
    click(listNamed('Upcoming'))
    // A day of the week is the heading's to say; Later rows carry their own.
    expect(rowDues()).toEqual([null, 'Due 20 Jul'])
    click(listNamed('Done'))
    expect(rowDues()).toEqual(['Due 11 Jul'])
  })
})

describe('opening a task from its row', () => {
  const dialog = () => document.querySelector('dialog')
  const closeDialog = () => click(buttonNamed('Cancel'))

  it('opens from the name and from a free part of the row, and offers Delete there', () => {
    seed([{ text: 'Call', due: '2023-07-11' }])
    renderApp()
    expect(document.querySelectorAll('.task button')).toHaveLength(1)

    click($('.task__name'))
    expect([...dialog()!.querySelectorAll('button')].map((button) => button.textContent)).toContain('Delete')
    closeDialog()
    expect(document.activeElement).toBe($('.task__name'))

    click($('.task__meta'))
    expect(dialog()).not.toBeNull()
  })

  it('does not open from the checkbox', () => {
    seed([{ text: 'Call', due: '2023-07-11' }])
    renderApp()
    click($('.task__check input'))
    expect(dialog()).toBeNull()
  })

  it('describes the checkbox by the steps done, and hatches it by their share', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{
      id: 's', text: 'Draft', category: 'Work', priority: 'high', completed: false, due: '2023-07-11',
      steps: [{ id: 'a', text: 'One', done: true }, { id: 'b', text: 'Two', done: false }],
    }]))
    renderApp()
    const check = $('.task__check input')
    expect(document.getElementById(check.getAttribute('aria-describedby')!)?.textContent).toContain('1 of 2 steps done')
    expect($('.task__check .ui-checkbox__fill').style.getPropertyValue('--checkbox-progress')).toBe('0.5')
    expect($('.task__meta').textContent).toBe('Work·High priority')
  })
})

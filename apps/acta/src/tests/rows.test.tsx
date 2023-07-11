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
      { text: 'Finished', due: '2023-07-11', completed: true },
    ])
    renderApp()
    click(listNamed('Upcoming'))
    expect(rowDues()).toEqual(['Due 12 Jul'])
    click(listNamed('Done'))
    expect(rowDues()).toEqual(['Due 11 Jul'])
  })
})

describe('row actions', () => {
  it('names Edit and Delete after the task, and the dialog Edit opens offers Delete', () => {
    seed([{ text: 'Call', due: '2023-07-11' }])
    renderApp()
    const edit = buttonNamed('Edit “Call”')
    // Below 768 px Edit covers the row and Delete leaves it; both stay real buttons.
    expect(edit.classList.contains('task__action--edit')).toBe(true)
    expect(buttonNamed('Delete “Call”').classList.contains('task__action--delete')).toBe(true)

    click(edit)
    const dialog = $('dialog')
    expect([...dialog.querySelectorAll('button')].map((button) => button.textContent)).toContain('Delete')
  })
})

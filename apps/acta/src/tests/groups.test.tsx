import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, click, listNamed, priorityNamed, renderApp, setupApp, submit, type } from './testing'

setupApp()

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2023, 6, 11, 9))
})
afterEach(() => vi.useRealTimers())

function seed(tasks: { text: string; due: string; time?: string; completed?: boolean; priority?: string }[]) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(tasks.map((task, index) => ({
      id: `t${index}`,
      category: 'General',
      priority: 'none',
      completed: false,
      ...(task.completed && { completedOn: '2023-07-11' }),
      ...task,
    }))),
  )
}

/** Each group as its heading and its rows' names. */
const groups = () =>
  [...document.querySelectorAll('.task-group')].map((group) => [
    group.querySelector('h2')!.textContent,
    [...group.querySelectorAll('.task__text')].map((name) => name.textContent),
  ])
const check = (name: string) =>
  [...document.querySelectorAll<HTMLInputElement>('.task__check input')]
    .find((input) => document.getElementById(input.getAttribute('aria-labelledby')!)!.textContent === name)!
const tick = (name: string) => {
  act(() => check(name).focus())
  click(check(name))
}
const fold = () => $('.task-group__fold')
const DONE_LINE = 'Everything due today is done.'
const doneLine = () => document.querySelector('.tasks-clear')?.textContent ?? null

describe('Today’s groups', () => {
  it('shows Overdue, To do with timed tasks first, then Done, each with its count', () => {
    seed([
      { text: 'Watered', due: '2023-07-11', completed: true },
      { text: 'Plain', due: '2023-07-11' },
      { text: 'Timed', due: '2023-07-11', time: '14:30' },
      { text: 'Late', due: '2023-07-09' },
    ])
    renderApp()
    expect(groups()).toEqual([['Overdue', ['Late']], ['To do', ['Timed', 'Plain']], ['Done', ['Watered']]])
    expect([...document.querySelectorAll('.task-group__count')].map((count) => count.textContent)).toEqual(['1 task', '2 tasks', '1 task'])
    expect(doneLine()).toBeNull()
  })

  it('leaves out empty groups and says when the day is done, unless a filter is on', () => {
    seed([{ text: 'Watered', due: '2023-07-11', completed: true, priority: 'high' }])
    renderApp()
    expect(groups()).toEqual([['Done', ['Watered']]])
    expect(doneLine()).toBe(DONE_LINE)
    click(priorityNamed('High'))
    expect(doneLine()).toBeNull()
  })

  it('has no groups outside Today', () => {
    seed([{ text: 'Watered', due: '2023-07-11', completed: true }])
    renderApp()
    click(listNamed('Done'))
    expect(document.querySelector('.task-group')).toBeNull()
  })
})

describe('the Done fold', () => {
  it('starts folded and opens on its button, which names the count', () => {
    seed([{ text: 'Watered', due: '2023-07-11', completed: true }])
    renderApp()
    expect(fold().textContent).toBe('Done · 1')
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    expect($('#today-done-list').className).toContain('tasks--folded')
    click(fold())
    expect(fold().getAttribute('aria-expanded')).toBe('true')
    expect($('#today-done-list').className).not.toContain('tasks--folded')
  })

  it('is folded again on the next visit', () => {
    seed([{ text: 'Watered', due: '2023-07-11', completed: true }])
    renderApp()
    click(fold())
    click(listNamed('Upcoming'))
    click(listNamed('Today'))
    expect(fold().getAttribute('aria-expanded')).toBe('false')
  })
})

describe('ticking in Today', () => {
  it('moves the task to Done and back, updates the figure and keeps focus on it', () => {
    seed([{ text: 'Call', due: '2023-07-11' }, { text: 'Late', due: '2023-07-09' }])
    renderApp()
    tick('Late')
    expect(groups()).toEqual([['To do', ['Call']], ['Done', ['Late']]])
    expect($('.ui-overview__line').textContent).toBe('1/2 done today')
    expect(document.activeElement).toBe(check('Late'))
    expect($('.acta-added').textContent).toBe('')

    tick('Late')
    expect(groups()).toEqual([['Overdue', ['Late']], ['To do', ['Call']]])
    expect(document.activeElement).toBe(check('Late'))
  })

  it('puts focus on the fold button when the row lands in the folded group', () => {
    seed([{ text: 'Call', due: '2023-07-11' }])
    renderApp()
    // jsdom applies no styles: stand in for the folded list, whose rows cannot take focus.
    const focus = HTMLInputElement.prototype.focus
    vi.spyOn(HTMLInputElement.prototype, 'focus').mockImplementation(function (this: HTMLInputElement) {
      if (!this.closest('.tasks--folded')) focus.call(this)
    })
    click(check('Call'))
    expect(document.activeElement).toBe(fold())
  })
})

describe('editing in Today', () => {
  it('opens Done while one of its tasks is in the editor, so focus can return to it', () => {
    seed([{ text: 'Watered', due: '2023-07-11', completed: true }])
    renderApp()
    click($('.task__name'))
    expect(fold().getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps focus on the name when a new date moves the row to another group', () => {
    seed([{ text: 'Call', due: '2023-07-11' }])
    renderApp()
    act(() => $('.task__name').focus())
    click($('.task__name'))
    type($<HTMLInputElement>('dialog input[type="date"]'), '2023-07-09')
    submit($<HTMLFormElement>('dialog form'))
    expect(groups()).toEqual([['Overdue', ['Call']]])
    expect(document.activeElement).toBe($('.task__name'))
  })
})

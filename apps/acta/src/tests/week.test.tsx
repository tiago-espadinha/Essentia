import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, listNamed, openTask, renderApp, searchField, setupApp, submit, taskTexts, type } from './testing'

setupApp()

/** Noon on a December 2026 day; the 16th is a Wednesday. */
const on = (day: number) => vi.setSystemTime(new Date(2026, 11, day, 12))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  on(16)
})
afterEach(() => vi.useRealTimers())

function seed(dues: Record<string, string>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.entries(dues).map(([text, due], index) => (
    { id: `t${index}`, text, due, category: 'General', priority: 'none', completed: false }
  ))))
}

function upcoming() {
  renderApp()
  click(listNamed('Upcoming'))
}

const words = (element: Element) => (element.textContent ?? '').replace(/\s+/g, ' ')
const title = () => words($('#list-title'))
const days = () => [...document.querySelectorAll('.day')].map((day) => ({
  name: day.querySelector('.day__name')!.textContent,
  tasks: [...day.querySelectorAll('.task__text')].map((text) => text.textContent),
  none: day.querySelector('.day__none')?.textContent ?? null,
}))
const later = () => [...document.querySelectorAll('#upcoming-later-list .task__text')].map((text) => text.textContent)
const arrow = (name: 'Earlier week' | 'Later week') => $<HTMLButtonElement>(`button[title="${name}"]`)
const back = () => $<HTMLButtonElement>('.period-now')

describe('the week sheet', () => {
  it('opens on the days up to Sunday, with each task once on its day or in Later', () => {
    seed({ Friday: '2026-12-18', 'Next Monday': '2026-12-21', 'Next year': '2027-01-05' })
    upcoming()
    expect(title()).toBe('14 – 20 Dec 2026')
    expect(days()).toEqual([
      { name: 'Tomorrow', tasks: [], none: 'Nothing planned' },
      { name: 'Friday', tasks: ['Friday'], none: null },
      { name: 'Saturday', tasks: [], none: 'Nothing planned' },
      { name: 'Sunday', tasks: [], none: 'Nothing planned' },
    ])
    expect(later()).toEqual(['Next Monday', 'Next year'])
    expect(taskTexts()).toEqual(['Friday', 'Next Monday', 'Next year'])
    expect(arrow('Earlier week').disabled).toBe(true)
    expect(back().hidden).toBe(true)
  })

  it('moves week by week and returns, leaving focus on Later week', () => {
    seed({ Friday: '2026-12-18', 'Next Monday': '2026-12-21' })
    upcoming()
    click(arrow('Later week'))
    expect(title()).toBe('21 – 27 Dec 2026')
    expect(days()).toHaveLength(7)
    expect(taskTexts()).toEqual(['Next Monday'])
    expect(back().textContent).toBe('This week')

    click(arrow('Later week'))
    expect(title()).toBe('28 Dec 2026 – 3 Jan 2027')
    click(back())
    expect(title()).toBe('14 – 20 Dec 2026')
    expect(back().hidden).toBe(true)
    expect(document.activeElement).toBe(arrow('Later week'))

    click(arrow('Later week'))
    act(() => arrow('Earlier week').focus())
    click(arrow('Earlier week'))
    expect(document.activeElement).toBe(arrow('Later week'))
  })

  it('opens on the next week on a Sunday', () => {
    on(20)
    upcoming()
    expect(title()).toBe('21 – 27 Dec 2026')
    expect(days().map((day) => day.name)).toEqual(['Tomorrow', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    expect(arrow('Earlier week').disabled).toBe(true)
    click(arrow('Later week'))
    expect(back().textContent).toBe('Next week')
  })

  it('opens on the opening week again each time the view is chosen', () => {
    upcoming()
    click(arrow('Later week'))
    click(listNamed('Today'))
    click(listNamed('Upcoming'))
    expect(title()).toBe('14 – 20 Dec 2026')
  })

  it('does not call a day the filters emptied free', () => {
    seed({ Report: '2026-12-17', Call: '2026-12-18', 'Far report': '2027-01-05' })
    upcoming()
    type(searchField(), 'call')
    expect(days().slice(0, 3).map((day) => day.none)).toEqual(['Nothing matches', null, 'Nothing planned'])

    // A match in another week keeps the sheet.
    type(searchField(), 'far')
    expect(later()).toEqual(['Far report'])
    expect(document.querySelector('.empty')).toBeNull()

    type(searchField(), 'nowhere')
    expect($('.empty__title').textContent).toBe('No tasks match.')
    click(buttonNamed('Clear filters'))
    expect(taskTexts()).toEqual(['Report', 'Call', 'Far report'])
  })

  it('writes a new task on the empty day that was pressed', () => {
    upcoming()
    expect($('#plan-2026-12-19').getAttribute('aria-label')).toBe('Nothing planned. Add a task for Saturday, 19 Dec')
    click($('#plan-2026-12-19'))
    type($<HTMLInputElement>('#new-text'), 'Market')
    submit($<HTMLFormElement>('#new-form'))
    expect(days()[2]).toEqual({ name: 'Saturday', tasks: ['Market'], none: null })
    // The button is gone, so focus moves on to the add field.
    expect(document.activeElement).toBe($('#add-task'))
  })

  it('hands focus back to the day when the new task is cancelled', () => {
    upcoming()
    click($('#plan-2026-12-19'))
    click(buttonNamed('Cancel'))
    expect(document.activeElement).toBe($('#plan-2026-12-19'))
  })

  it('closes the side panel of a task that the shown week leaves behind', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    seed({ Friday: '2026-12-18' })
    upcoming()
    openTask('Friday')
    expect(document.querySelector('.panel')).not.toBeNull()
    click(arrow('Later week'))
    expect(document.querySelector('.panel')).toBeNull()
    expect(taskTexts()).toEqual([])
  })
})

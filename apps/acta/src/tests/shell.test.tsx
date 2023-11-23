import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { addDays, nextSevenDays, todayIso, createTask } from '../domain/tasks'
import { $, addTask, buttonNamed, categoryNamed, click, listNamed, priorityNamed, renderApp, searchField, setupApp, submit, taskTexts, type, deleteTask } from './testing'

setupApp()

const menuItem = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('.ui-view-menu__item')].find((item) => item.querySelector('.ui-view-menu__name')?.textContent === name)!

/** A task through the dialog, so it can take a category. */
function addIn(text: string, category: string) {
  click(buttonNamed('New task'))
  type($<HTMLInputElement>('dialog #task-new-text, dialog input'), text)
  type($<HTMLInputElement>('dialog input[list]'), category)
  submit($<HTMLFormElement>('dialog form'))
}

describe('views', () => {
  it('switches from the header tabs and the view menu, keeping the sidebar', () => {
    renderApp()
    const sidebar = $('.ui-desk__side')
    click(listNamed('Upcoming'))
    expect($('.acta--upcoming #list-title').textContent).toMatch(/\d{4}$/)
    expect($('.ui-desk__side')).toBe(sidebar)

    click($('.ui-view-menu__button'))
    expect([...document.querySelectorAll('.ui-view-menu__name')].map((name) => name.textContent)).toEqual(['Today', 'Upcoming', 'Someday', 'Done', 'New task'])
    click(menuItem('Someday'))
    expect($('#list-title').textContent).toBe('Someday')
    expect(document.querySelector('.ui-create-pill')).toBeNull()
  })

  it('opens New task from the view menu', () => {
    renderApp()
    click($('.ui-view-menu__button'))
    click(menuItem('New task'))
    expect($('dialog .ui-dialog__title').textContent).toBe('New task')
  })
})

describe('the figure and the next seven days', () => {
  it('counts open tasks due on each day from tomorrow to the seventh', () => {
    const today = '2026-12-28'
    const due = (day: number) => createTask('t', String(day), addDays(today, day))
    const days = nextSevenDays([due(0), due(1), due(1), { ...due(2), completed: true }, due(7), due(8)], today)
    expect(days.map((day) => day.count)).toEqual([2, 0, 0, 0, 0, 0, 1])
    expect(days.at(-1)!.due).toBe('2027-01-04')
  })

  it('says each day in full for screen readers, and the phone line', () => {
    renderApp()
    expect($('.ui-overview__line').textContent).toBe('Nothing due today')
    addTask('Now')
    expect($('.ui-overview__line').textContent).toBe('0/1 done today')
    const tomorrow = new Date(`${addDays(todayIso(), 1)}T00:00:00Z`)
    const name = tomorrow.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })
    const spoken = [...document.querySelectorAll('.next-days__day .visually-hidden')].map((day) => day.textContent)
    expect(spoken).toHaveLength(7)
    expect(spoken[0]).toContain(name)
    expect(spoken[0]).toContain('No tasks')
  })
})

describe('Find', () => {
  it('picks a category in the sheet, counts it, clears it and gives focus back', () => {
    renderApp()
    expect(document.getElementById('find-button')).toBeNull()
    addIn('One', 'Home')
    addIn('Two', 'Work')
    click($('#find-button'))
    const row = [...document.querySelectorAll<HTMLElement>('dialog .category-list__row')].find((item) => item.textContent?.startsWith('Work'))!
    click(row)
    expect(categoryNamed('Work').getAttribute('aria-pressed')).toBe('true')
    expect($('.ui-filter-count').textContent).toBe(', 1 active')
    expect($('.title-note').textContent).toBe('Showing Work')

    click($('.ui-find-sheet__clear'))
    expect(document.querySelector('.ui-filter-count')).toBeNull()
    expect(document.querySelector('dialog')).not.toBeNull()
    click($('.ui-dialog__footer .ui-button--primary'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
  })
})

describe('a dialog opened from the Find sheet', () => {
  it('closes alone, leaving the sheet', () => {
    renderApp()
    addIn('One', 'Home')
    click($('#find-button'))
    click($('#sheet-categories-toggle'))
    click(document.getElementById('sheet-category-rename-Home')!)
    const inner = [...document.querySelectorAll('dialog')].at(-1)!
    act(() => { inner.dispatchEvent(new Event('close')) })
    expect(document.querySelectorAll('dialog')).toHaveLength(1)
    expect($('dialog .ui-dialog__title').textContent).toBe('Find')
  })
})

describe('without the add field, as on phones', () => {
  it.each([['Today', '.ui-create-pill'], ['Someday', '.ui-view-menu__button']])('sends focus on once the last task of %s is deleted', (view, landing) => {
    renderApp()
    click(listNamed(view))
    addTask('Only')
    // jsdom applies no CSS: stand in for display none.
    vi.spyOn($<HTMLInputElement>('#add-task'), 'focus').mockImplementation(() => {})
    act(() => $<HTMLInputElement>('#add-task').blur())
    vi.spyOn($('#new-task'), 'focus').mockImplementation(() => {})
    deleteTask('Only')
    expect(document.activeElement).toBe($(landing))
  })

  it('searches and picks a priority in the sheet, and Clear all resets both', () => {
    renderApp()
    addIn('One', 'Home')
    addIn('Two', 'Home')
    click($('#find-button'))
    // One category and no priority in use: nothing to start on but Done, never the search field.
    expect(document.activeElement).toBe($('.ui-dialog__footer .ui-button--primary'))
    type($<HTMLInputElement>('#sheet-task-search'), 'two')
    expect(searchField().value).toBe('two')
    expect(taskTexts()).toEqual(['Two'])
    expect($('.ui-filter-count').textContent).toBe(', 1 active')

    click($('.ui-find-sheet__clear'))
    expect(taskTexts()).toEqual(['Two', 'One'])
    expect($<HTMLInputElement>('#sheet-task-search').value).toBe('')
  })

  it('starts the sheet on a priority chip and closes it on Escape, keeping the search', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: '1', text: 'Review', completed: false, category: 'Work', due: todayIso(), priority: 'high' }]))
    renderApp()
    click($('#find-button'))
    const chip = $('dialog .priority-list button')
    expect(document.activeElement).toBe(chip)
    click(chip)
    expect(priorityNamed('High').getAttribute('aria-pressed')).toBe('true')

    const field = $<HTMLInputElement>('#sheet-task-search')
    type(field, 'rev')
    act(() => { field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(document.querySelector('dialog')).toBeNull()
    expect(searchField().value).toBe('rev')
    expect($('.title-note').textContent).toBe('Showing High priority and “rev”')
  })
})

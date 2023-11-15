import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { todayIso } from '../domain/tasks'
import {
  $, addTask, buttonNamed, categoryNamed, click, listNamed, priorityNamed, renderApp, searchField, setupApp, submit, taskTexts, type, undoText, unmount,
} from './testing'

setupApp()
afterEach(() => vi.useRealTimers())

describe('Acta', () => {
  it('starts with the empty state and no demo tasks', () => {
    renderApp()
    expect($('#empty-title').textContent).toBe('Nothing on the list.')
    expect(taskTexts()).toEqual([])
    expect(document.querySelector('[role="progressbar"]')).toBeNull()
  })

  it('adds tasks to the top, clears the input and keeps focus', () => {
    renderApp()
    addTask('First')
    addTask('  Second  ')

    expect(taskTexts()).toEqual(['Second', 'First'])
    expect($<HTMLInputElement>('#add-task').value).toBe('')
    expect(document.activeElement).toBe($('#add-task'))
    expect($('.ui-overview__value').textContent).toBe('0/2')
  })

  it('refuses an empty task with an inline error', () => {
    renderApp()
    submit($<HTMLFormElement>('form.add'))

    expect(taskTexts()).toEqual([])
    expect($('#add-task').getAttribute('aria-invalid')).toBe('true')
    expect($('#add-task-error').textContent).toBe('Write something first.')
    expect($('#add-task-error').getAttribute('role')).toBe('alert')
  })

  it('announces the error again on each refused submit', () => {
    renderApp()
    submit($<HTMLFormElement>('form.add'))
    const first = $('#add-task-error')
    submit($<HTMLFormElement>('form.add'))

    expect($('#add-task-error')).not.toBe(first)
    expect(first.isConnected).toBe(false)
  })

  it('completes and reopens a task', () => {
    renderApp()
    addTask('Write tests')
    const check = $<HTMLInputElement>('.task__check input')
    expect(document.getElementById(check.getAttribute('aria-labelledby')!)?.textContent).toBe('Write tests')

    click(check)
    expect(check.checked).toBe(true)
    expect($('.ui-overview__value').textContent).toBe('1/1')
    expect($('.ui-overview__caption').textContent).toBe('done today')

    click(check)
    expect(check.checked).toBe(false)
  })

  it('deletes a task', () => {
    renderApp()
    addTask('Keep')
    addTask('Drop')
    click(buttonNamed('Delete “Drop”'))

    expect(taskTexts()).toEqual(['Keep'])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(1)
  })

  it('keeps tasks after a reload', () => {
    renderApp()
    addTask('Persist me')
    click($('.task__check input'))
    unmount()

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(1)
    renderApp()
    expect(taskTexts()).toEqual(['Persist me'])
    expect($<HTMLInputElement>('.task__check input').checked).toBe(true)
  })

  it('warns when the list cannot be saved', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    renderApp()
    addTask('Unsaved')

    expect($('[role="alert"]').textContent).toMatch(/Couldn’t save on this device/)
    expect(taskTexts()).toEqual(['Unsaved'])
  })
})

describe('undoing a delete', () => {
  function checkOf(text: string): HTMLInputElement {
    const label = [...document.querySelectorAll('.task__text')].find((element) => element.textContent === text)!
    return document.querySelector(`[aria-labelledby="${label.id}"]`)!
  }

  it('puts the task back in its place, saved, and clears the notice', () => {
    renderApp()
    addTask('Third')
    addTask('Second')
    addTask('First')
    click(buttonNamed('Delete “Second”'))
    expect(undoText()).toBe('Deleted “Second”.Undo')

    click(buttonNamed('Undo'))
    expect(taskTexts()).toEqual(['First', 'Second', 'Third'])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toHaveLength(3)
    expect(undoText()).toBe('')
    expect(document.activeElement).toBe(checkOf('Second'))
  })

  it('puts the task back in its place when another was added since', () => {
    renderApp()
    addTask('Third')
    addTask('Second')
    addTask('First')
    click(buttonNamed('Delete “Second”'))
    addTask('New')

    click(buttonNamed('Undo'))
    expect(taskTexts()).toEqual(['New', 'First', 'Second', 'Third'])
  })

  it('offers undo only for the latest delete', () => {
    renderApp()
    addTask('One')
    addTask('Two')
    click(buttonNamed('Delete “Two”'))
    click(buttonNamed('Delete “One”'))
    expect(undoText()).toBe('Deleted “One”.Undo')

    click(buttonNamed('Undo'))
    expect(taskTexts()).toEqual(['One'])
  })

  it('does not keep the undo after a reload', () => {
    renderApp()
    addTask('Gone')
    click(buttonNamed('Delete “Gone”'))
    unmount()

    renderApp()
    expect(undoText()).toBe('')
  })

  it('moves focus to the next task, the previous one at the end, then the add field', () => {
    renderApp()
    addTask('C')
    addTask('B')
    addTask('A')
    click(buttonNamed('Delete “A”'))
    expect(document.activeElement).toBe(checkOf('B'))

    click(buttonNamed('Delete “C”'))
    expect(document.activeElement).toBe(checkOf('B'))

    click(buttonNamed('Delete “B”'))
    expect(document.activeElement).toBe($('#add-task'))
  })
})

describe('editing a task', () => {
  function field(label: string): HTMLInputElement {
    const labelElement = [...document.querySelectorAll('.editor label')].find((l) => l.textContent === label)
    return document.getElementById(labelElement!.getAttribute('for')!) as HTMLInputElement
  }

  it('saves text, category and due date', () => {
    renderApp()
    addTask('Draft')
    click(buttonNamed('Edit “Draft”'))
    expect(document.activeElement).toBe(field('Task'))

    type(field('Task'), 'Final')
    type(field('Category'), 'Design')
    type(field('Due date'), '2999-05-28')
    submit($<HTMLFormElement>('form.editor'))

    // Due in the future, it leaves Today for Upcoming, so focus goes to the add field.
    expect(taskTexts()).toEqual([])
    expect(document.activeElement).toBe($('#add-task'))
    click(listNamed('Upcoming'))
    expect(taskTexts()).toEqual(['Final'])
    expect($('.task__tag').textContent).toBe('Design')
    expect($('time').getAttribute('datetime')).toBe('2999-05-28')
    expect($('time').textContent).toBe('28 May')
  })

  it('marks an open task with a past due date as overdue', () => {
    renderApp()
    addTask('Late')
    click(buttonNamed('Edit “Late”'))
    type(field('Due date'), '2000-01-01')
    submit($<HTMLFormElement>('form.editor'))

    expect($('.task__due--over').textContent).toBe('Overdue · 1 Jan')
  })

  it('refuses empty text and keeps the editor open', () => {
    renderApp()
    addTask('Keep me')
    click(buttonNamed('Edit “Keep me”'))
    type(field('Task'), '  ')
    submit($<HTMLFormElement>('form.editor'))

    expect(field('Task').getAttribute('aria-invalid')).toBe('true')
    expect(document.querySelector('.field-error')?.textContent).toBe('A task needs some text.')
  })

  it('cancels with the button or Escape without saving', () => {
    renderApp()
    addTask('Original')
    click(buttonNamed('Edit “Original”'))
    type(field('Task'), 'Changed')
    click(buttonNamed('Cancel'))
    expect(taskTexts()).toEqual(['Original'])
    expect(document.activeElement).toBe(buttonNamed('Edit “Original”'))

    click(buttonNamed('Edit “Original”'))
    type(field('Task'), 'Changed')
    act(() => {
      field('Task').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(document.querySelector('form.editor')).toBeNull()
    expect(taskTexts()).toEqual(['Original'])
    expect(document.activeElement).toBe(buttonNamed('Edit “Original”'))
  })

  it('edits in a dialog whose Delete removes the task with Undo', () => {
    renderApp()
    addTask('First')
    addTask('Second')
    click(buttonNamed('Edit “First”'))
    expect($('dialog .ui-dialog__title').textContent).toBe('Edit task')

    click(buttonNamed('Delete'))
    expect(document.querySelector('form.editor')).toBeNull()
    expect(taskTexts()).toEqual(['Second'])
    expect(document.activeElement).toBe($('.task__check input'))
    expect($('.undo__text').textContent).toBe('Deleted “First”.')
  })

  it('does not pull focus back to the row when a filter shows it again', () => {
    renderApp()
    addTask('Open')
    click(buttonNamed('Edit “Open”'))
    click(buttonNamed('Cancel'))
    type(searchField(), 'nothing')
    act(() => searchField().focus())
    type(searchField(), '')

    expect(document.activeElement).toBe(searchField())
  })

  it('moves focus to the add field when the saved task leaves the filter', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: '1', text: 'Move me', completed: false, category: 'Work', due: '' },
        { id: '2', text: 'Stay', completed: false, category: 'Work', due: '' },
        { id: '3', text: 'Sketch', completed: false, category: 'Design', due: '' },
      ]),
    )
    renderApp()
    click(listNamed('Someday'))
    click(categoryNamed('Work'))
    click(buttonNamed('Edit “Move me”'))
    type(field('Category'), 'Design')
    submit($<HTMLFormElement>('form.editor'))

    expect(taskTexts()).toEqual(['Stay'])
    expect(document.activeElement).toBe($('#add-task'))
  })

  it('returns focus to Edit after saving a task that stays in view', () => {
    renderApp()
    addTask('Keep')
    click(buttonNamed('Edit “Keep”'))
    type(field('Task'), 'Kept')
    submit($<HTMLFormElement>('form.editor'))

    expect(taskTexts()).toEqual(['Kept'])
    expect(document.activeElement).toBe(buttonNamed('Edit “Kept”'))
  })

  it('creates a task from the header New task, due today in Today, and returns focus', () => {
    renderApp()
    addTask('Existing')
    click($('#new-task'))
    expect($('dialog .ui-dialog__title').textContent).toBe('New task')
    expect(() => buttonNamed('Delete')).toThrow()
    expect(field('Due date').value).toBe(todayIso())

    type(field('Task'), 'From the dialog')
    submit($<HTMLFormElement>('form.editor'))
    expect(document.querySelector('form.editor')).toBeNull()
    expect(taskTexts()).toEqual(['From the dialog', 'Existing'])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)[0]).toMatchObject({ text: 'From the dialog', due: todayIso() })
    expect(document.activeElement).toBe($('#new-task'))
  })

  it('opens New task undated outside Today, and Cancel returns focus to it', () => {
    renderApp()
    click(listNamed('Someday'))
    click($('#new-task'))
    expect(field('Due date').value).toBe('')

    click(buttonNamed('Cancel'))
    expect(document.querySelector('form.editor')).toBeNull()
    expect(document.activeElement).toBe($('#new-task'))
  })
})

describe('lists and filters', () => {
  function checkboxOf(text: string): HTMLInputElement {
    const label = [...document.querySelectorAll('.task__text')].find((element) => element.textContent === text)!
    return document.querySelector(`[aria-labelledby="${label.id}"]`)!
  }

  function seed() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: '1', text: 'Sketch', completed: false, category: 'Design', due: '' },
        { id: '2', text: 'Ship', completed: true, category: 'Work', due: '' },
        { id: '3', text: 'Review', completed: false, category: 'Work', due: '', priority: 'high' },
      ]),
    )
    renderApp()
  }

  it('opens on Today and shows each list from the header tabs', () => {
    seed()
    expect(listNamed('Today').getAttribute('aria-current')).toBe('true')
    expect(taskTexts()).toEqual([])
    expect($('.empty__title').textContent).toBe('Nothing due today.')

    click(listNamed('Someday'))
    expect(taskTexts()).toEqual(['Sketch', 'Review'])
    expect($('#list-title').textContent).toBe('Someday')

    click(listNamed('Done'))
    expect(taskTexts()).toEqual(['Ship'])
  })

  it('combines a category with the list, and toggles the category off', () => {
    seed()
    click(listNamed('Someday'))
    click(categoryNamed('Work'))
    expect(taskTexts()).toEqual(['Review'])
    expect(categoryNamed('Work').getAttribute('aria-pressed')).toBe('true')
    expect($('#list-title').textContent).toBe('Someday')
    expect($('.title-note').textContent).toBe('Showing Work')

    click(listNamed('Done'))
    expect(taskTexts()).toEqual(['Ship'])

    click(categoryNamed('Work'))
    expect(categoryNamed('Work').getAttribute('aria-pressed')).toBe('false')
    expect($('#list-title').textContent).toBe('Done')
  })

  it('narrows by priority in every view, and pressing it again clears it', () => {
    seed()
    click(listNamed('Someday'))
    click(priorityNamed('High'))
    expect(taskTexts()).toEqual(['Review'])
    expect(priorityNamed('High').getAttribute('aria-pressed')).toBe('true')
    expect($('.title-note').textContent).toBe('Showing High priority')

    click(listNamed('Done'))
    expect(taskTexts()).toEqual([])
    click(priorityNamed('High'))
    expect(priorityNamed('High').getAttribute('aria-pressed')).toBe('false')
    expect(taskTexts()).toEqual(['Ship'])
  })

  it('combines category, priority and search, and counts and names them', () => {
    seed()
    click(listNamed('Someday'))
    click(categoryNamed('Work'))
    click(priorityNamed('High'))
    type(searchField(), '  REV ')
    expect(taskTexts()).toEqual(['Review'])
    expect($('.title-note').textContent).toBe('Showing Work and High priority and “REV”')
    expect($('.ui-filter-count').textContent).toBe(', 3 active')

    click(listNamed('Done'))
    expect(searchField().value).toBe('  REV ')
    expect($('.empty--filtered .empty__title').textContent).toBe('No tasks match.')
  })

  it('drops the search once no task is left', () => {
    renderApp()
    addTask('Buy milk')
    type(searchField(), 'milk')
    click(buttonNamed('Delete “Buy milk”'))
    expect($('.title-note').textContent).toBe('All tasks')

    addTask('Bread')
    expect(taskTexts()).toEqual(['Bread'])
  })

  it('drops a priority filter once no task has that level', () => {
    seed()
    click(listNamed('Someday'))
    click(priorityNamed('High'))
    click(buttonNamed('Delete “Review”'))

    expect(taskTexts()).toEqual(['Sketch'])
    expect(document.querySelector('.title-note')).toBeNull()
    expect(document.querySelector('.priority-list')).toBeNull()

    click(buttonNamed(/^Undo/))
    expect(priorityNamed('High').getAttribute('aria-pressed')).toBe('false')
    expect(taskTexts()).toEqual(['Sketch', 'Review'])
  })

  it('moves focus on, and says where, when ticking a task out of the list', () => {
    seed()
    click(listNamed('Someday'))
    click(checkboxOf('Sketch'))
    expect(taskTexts()).toEqual(['Review'])
    expect($('.acta-added').textContent).toBe('Moved to Done.')
    expect(document.activeElement).toBe(checkboxOf('Review'))

    click(checkboxOf('Review'))
    expect(document.activeElement).toBe($('#add-task'))
    click(listNamed('Done'))
    expect(taskTexts()).toEqual(['Sketch', 'Ship', 'Review'])
  })

  it('keeps a task ticked in Today there for that day, and lets it go when unticked', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2023, 3, 10, 23, 59))
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { id: '1', text: 'Late', completed: false, category: 'Work', due: '2023-04-08' },
      { id: '2', text: 'Sketch', completed: true, category: 'Work', due: '', completedOn: '2023-04-10' },
    ]))
    renderApp()
    click(checkboxOf('Late'))
    expect(taskTexts()).toEqual(['Late', 'Sketch'])
    expect($('.ui-overview__value').textContent).toBe('2/2')
    expect(document.querySelector('.acta-added')?.textContent ?? '').toBe('')

    // Undated and unticked, it has nothing left to hold it in Today.
    click(checkboxOf('Sketch'))
    expect(taskTexts()).toEqual(['Late'])
    expect($('.acta-added').textContent).toBe('Moved to Someday.')
    expect(document.activeElement).toBe(checkboxOf('Late'))

    unmount()
    vi.setSystemTime(new Date(2023, 3, 11, 0, 1))
    renderApp()
    expect(taskTexts()).toEqual([])
    click(listNamed('Done'))
    expect(taskTexts()).toEqual(['Late'])
  })

  it('shows a filtered empty state that resets the filters', () => {
    seed()
    click(listNamed('Done'))
    click(categoryNamed('Design'))
    expect(taskTexts()).toEqual([])
    expect($('.empty--filtered .empty__title').textContent).toBe('No tasks match.')

    type(searchField(), 'ship')
    click(buttonNamed('Clear filters'))
    expect(taskTexts()).toEqual(['Ship'])
    expect(document.activeElement).toBe($('#add-task'))
    expect(searchField().value).toBe('')
    expect(categoryNamed('Design').getAttribute('aria-pressed')).toBe('false')
  })

  it('drops a category filter once only one category is left', () => {
    seed()
    click(listNamed('Someday'))
    click(categoryNamed('Design'))
    click(buttonNamed('Edit “Sketch”'))
    const category = document.querySelector<HTMLInputElement>('.editor input[list]')!
    type(category, 'Work')
    submit($<HTMLFormElement>('form.editor'))
    expect(document.querySelector('.category-list__row')).toBeNull()

    addTask('New')
    expect($('#list-title').textContent).toBe('Someday')
    expect(taskTexts()).toEqual(['New', 'Sketch', 'Review'])
  })

  it('drops a category filter when its last task is deleted', () => {
    seed()
    click(listNamed('Someday'))
    click(categoryNamed('Design'))
    click(buttonNamed('Delete “Sketch”'))
    expect($('#list-title').textContent).toBe('Someday')
    expect(taskTexts()).toEqual(['Review'])
  })

  it('says where a quick-added task went when a filter hides it', () => {
    seed()
    click(listNamed('Someday'))
    click(priorityNamed('High'))
    addTask('Plain')

    expect(taskTexts()).toEqual(['Review'])
    expect($('.acta-added').textContent).toBe('Added to Someday.')
  })

  it('deletes from the dialog with Undo after the task has left the view', () => {
    seed()
    click(listNamed('Someday'))
    click(buttonNamed('Edit “Sketch”'))
    type(searchField(), 'review')
    click(buttonNamed('Delete'))

    expect(undoText()).toContain('Deleted “Sketch”.')
    click(buttonNamed(/^Undo/))
    type(searchField(), '')
    expect(taskTexts()).toEqual(['Sketch', 'Review'])
  })
})

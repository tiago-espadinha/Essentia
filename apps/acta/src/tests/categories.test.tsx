import { categoryTone } from '@essentia/ui'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, addTask, buttonNamed, categoryNamed, click, listNamed, renderApp, setupApp, submit, taskTexts, type, unmount } from './testing'

setupApp()
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true }

const categoryOf = (text: string) =>
  [...document.querySelectorAll('.task')].find((row) => row.querySelector('.task__text')?.textContent === text)
    ?.querySelector('.task__tag')?.textContent

function seed(tasks: { text: string; category: string; completed?: boolean; tone?: number }[]) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(tasks.map((task, index) => ({ id: String(index + 1), completed: false, due: '', ...task }))),
  )
  renderApp()
  // The seeded tasks are undated.
  click(listNamed('Someday'))
}

describe('choosing a category while adding', () => {
  it('files the task under the typed category, reusing the spelling in use, then resets', () => {
    seed([{ text: 'Review', category: 'Work' }])
    const input = $<HTMLInputElement>('#add-category')
    expect(input.placeholder).toBe('General')
    expect([...document.querySelectorAll('#add-categories option')].map((option) => option.getAttribute('value'))).toEqual(['Work'])

    type(input, '  work ')
    addTask('Ship')
    expect(categoryOf('Ship')).toBe('Work')
    expect(input.value).toBe('')

    addTask('Water plants')
    expect(categoryOf('Water plants')).toBe('General')
  })

  it('collapses spaces in a new category name', () => {
    renderApp()
    type($<HTMLInputElement>('#add-category'), ' Deep    work ')
    addTask('Write')
    expect(categoryOf('Write')).toBe('Deep work')
  })
})

describe('filtering by category', () => {
  it('lists spellings that differ only in case as one chip that finds them all', () => {
    seed([
      { text: 'One', category: 'work' },
      { text: 'Two', category: 'WORK' },
      { text: 'Three', category: 'Home' },
    ])
    expect([...document.querySelectorAll('.ui-desk__filters .category-list__name')].map((row) => row.textContent)).toEqual(['All tasks', 'Home', 'work'])
    click(categoryNamed('work'))
    expect(taskTexts()).toEqual(['One', 'Two'])
  })

  it('keeps the filter when a task moves between spellings of its category', () => {
    seed([
      { text: 'One', category: 'Work' },
      { text: 'Two', category: 'Work' },
      { text: 'Three', category: 'Home' },
    ])
    click(categoryNamed('Work'))
    click(buttonNamed('Edit “One”'))
    type(document.querySelector<HTMLInputElement>('.editor input[list]')!, 'WORK')
    submit($<HTMLFormElement>('form.editor'))
    expect(taskTexts()).toEqual(['One', 'Two'])
    expect(categoryOf('One')).toBe('Work')
  })
})

describe('managing categories', () => {
  const seedThree = () =>
    seed([
      { text: 'Write', category: 'Work' },
      { text: 'Ship', category: 'work', completed: true },
      { text: 'Cook', category: 'Home' },
      { text: 'Misc', category: 'General' },
    ])
  const openManager = () => click(buttonNamed('Manage categories'))
  // The colour control has its own tests; these read the name, count and actions.
  const rows = () => [...document.querySelectorAll('.categories__row')].map((row) => {
    const copy = row.cloneNode(true) as Element
    copy.querySelector('.categories__colour')?.remove()
    return copy.textContent
  })
  const nameInput = () => $<HTMLInputElement>('#category-name')

  it('lists every category with its task count; General has no actions', () => {
    seedThree()
    expect(buttonNamed('Manage categories').getAttribute('aria-expanded')).toBe('false')
    openManager()
    expect(buttonNamed('Manage categories').getAttribute('aria-expanded')).toBe('true')
    expect(rows()).toEqual([
      'General1 task',
      'Home1 taskRename “Home”Remove “Home”',
      'Work2 tasksRename “Work”Remove “Work”',
    ])
  })

  it('renames a category on all its tasks and the filter follows', () => {
    seedThree()
    click(categoryNamed('Work'))
    openManager()
    click(buttonNamed('Rename “Work”'))
    expect($('#category-title').textContent).toBe('Rename “Work”')
    type(nameInput(), '  Office   hours ')
    expect($('#category-outcome').textContent).toBe('2 tasks move to “Office hours”.')
    click(buttonNamed('Rename'))

    expect(document.querySelector('dialog')).toBeNull()
    expect(categoryOf('Write')).toBe('Office hours')
    expect($('.title-note').textContent).toBe('Showing Office hours')
    expect(taskTexts()).toEqual(['Write'])
    expect(document.activeElement).toBe(buttonNamed('Rename “Office hours”'))
    expect($('.categories__status').textContent).toBe('Tasks filed under “Work” are now under “Office hours”.')
    click(listNamed('Done'))
    expect(categoryOf('Ship')).toBe('Office hours')
  })

  it('says a rename into an existing category merges, and changes nothing on cancel', () => {
    seedThree()
    openManager()
    click(buttonNamed('Rename “Work”'))
    type(nameInput(), 'HOME')
    expect($('#category-outcome').textContent).toBe('“Home” already exists, so the two become one: 2 tasks move to it.')
    click(buttonNamed('Cancel'))
    expect(categoryOf('Write')).toBe('Work')

    click(buttonNamed('Rename “Work”'))
    type(nameInput(), 'HOME')
    click(buttonNamed('Merge'))
    expect(rows()).toEqual(['General1 task', 'Home3 tasksRename “Home”Remove “Home”'])
    expect(categoryOf('Write')).toBe('Home')
  })

  it.each([
    ['   ', 'Name the category.'],
    [' Work ', 'That is already its name.'],
  ])('refuses the name %j inline and saves nothing', (value, message) => {
    seedThree()
    openManager()
    click(buttonNamed('Rename “Work”'))
    type(nameInput(), value)
    submit($<HTMLFormElement>('dialog form'))
    expect($('#category-error').textContent).toBe(message)
    expect(nameInput().getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(nameInput())
    expect(categoryOf('Write')).toBe('Work')
  })

  it('removes a category by moving its tasks to General, after saying so', () => {
    seedThree()
    click(categoryNamed('Home'))
    openManager()
    click(buttonNamed('Remove “Home”'))
    expect($('#category-outcome').textContent).toBe('1 task moves to General.')
    expect(document.activeElement).toBe(buttonNamed('Cancel'))
    click(buttonNamed('Move and remove'))

    expect(categoryOf('Cook')).toBe('General')
    expect(rows()).toEqual(['General2 tasks', 'Work2 tasksRename “Work”Remove “Work”'])
    expect($('#list-title').textContent).toBe('Someday')
    expect(document.activeElement).toBe(buttonNamed('Manage categories'))
  })

  it('keeps the moves after a reload', () => {
    seedThree()
    openManager()
    click(buttonNamed('Rename “Work”'))
    type(nameInput(), 'Office')
    click(buttonNamed('Rename'))
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { text: string; category: string }[]
    expect(stored.map((task) => [task.text, task.category])).toEqual([
      ['Write', 'Office'], ['Ship', 'Office'], ['Cook', 'Home'], ['Misc', 'General'],
    ])
  })
})

describe('category colours', () => {
  const seedColours = () =>
    seed([
      { text: 'Write', category: 'Work' },
      { text: 'Ship', category: 'Work' },
      { text: 'Cook', category: 'Home' },
      { text: 'Misc', category: 'General' },
    ])
  const openManager = () => click(buttonNamed('Manage categories'))
  const colourSelect = (name: string) => $<HTMLSelectElement>(`#category-colour-${encodeURIComponent(name)}`)
  const markerTone = (element: Element | null | undefined) => element?.querySelector('.category-marker')?.getAttribute('data-category-tone')
  const rowOf = (text: string) =>
    [...document.querySelectorAll('.task')].find((row) => row.querySelector('.task__text')?.textContent === text)
  const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { text: string; tone?: number }[]

  function choose(select: HTMLSelectElement, value: string) {
    act(() => {
      select.value = value
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  it('marks each category beside its name, hidden from assistive technology, with General as the neutral ring', () => {
    seedColours()
    for (const name of ['General', 'Home', 'Work']) {
      const row = categoryNamed(name)
      const marker = row.querySelector('.category-marker')!
      expect(marker.getAttribute('aria-hidden')).toBe('true')
      expect(marker.nextElementSibling?.textContent).toBe(name)
      // The name stays the button's accessible text; the dot adds nothing to it.
      expect(row.textContent).toMatch(new RegExp(`^${name}, \\d+$`))
    }
    expect(markerTone(categoryNamed('General'))).toBe('0')
    expect(markerTone(rowOf('Misc')?.querySelector('.task__tag'))).toBe('0')
    const home = markerTone(categoryNamed('Home'))
    expect(markerTone(rowOf('Cook')?.querySelector('.task__tag'))).toBe(home)
    expect(rowOf('Cook')?.querySelector('.task__tag')?.textContent).toBe('Home')
    // Two categories never share a hue while there are six to go round.
    expect(home).not.toBe(markerTone(categoryNamed('Work')))
  })

  it('offers Auto and the six colours for every category but General', () => {
    seedColours()
    openManager()
    expect(document.querySelector('#category-colour-General')).toBeNull()
    const select = colourSelect('Work')
    expect(document.querySelector(`label[for="${select.id}"]`)?.textContent).toBe('Colour of “Work”')
    expect([...select.options].map((option) => option.textContent)).toEqual(['Auto', 'Ochre', 'Teal', 'Rose', 'Olive', 'Slate', 'Umber'])
    expect(select.value).toBe('auto')
  })

  it('recolours the category everywhere, keeps it after a reload, and Auto returns the name colour', () => {
    seedColours()
    openManager()
    const chosen = categoryTone('Work') === 3 ? '4' : '3'
    choose(colourSelect('Work'), chosen)
    expect(markerTone(categoryNamed('Work'))).toBe(chosen)
    expect(markerTone(rowOf('Write')?.querySelector('.task__tag'))).toBe(chosen)
    expect(markerTone(rowOf('Ship')?.querySelector('.task__tag'))).toBe(chosen)
    expect(markerTone(document.querySelector('.categories__row:last-child .categories__name'))).toBe(chosen)
    expect(stored().filter((task) => task.tone !== undefined).map((task) => [task.text, task.tone])).toEqual([['Write', Number(chosen)], ['Ship', Number(chosen)]])

    unmount()
    renderApp()
    click(listNamed('Someday'))
    expect(markerTone(categoryNamed('Work'))).toBe(chosen)
    openManager()
    expect(colourSelect('Work').value).toBe(chosen)

    choose(colourSelect('Work'), 'auto')
    expect(stored().every((task) => task.tone === undefined)).toBe(true)
    expect(colourSelect('Work').value).toBe('auto')
  })

  it('gives a task added to a coloured category its colour', () => {
    seed([{ text: 'Write', category: 'Work', tone: 6 }, { text: 'Cook', category: 'Home' }])
    type($<HTMLInputElement>('#add-category'), 'work')
    addTask('Ship')
    expect(markerTone(rowOf('Ship')?.querySelector('.task__tag'))).toBe('6')
  })
})

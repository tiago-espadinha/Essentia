import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTES_KEY } from '../data/storage'
import { $, buttonNamed, click, newNote, press, renderApp, rowTitles, setupApp, type, openFind } from './testing'

setupApp()
HTMLDialogElement.prototype.close = function () { this.open = false }

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(width >= 1024px)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

function seed(notes: { title: string; folder?: string; tags?: string[] }[]) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes.map(({ title, folder = '', tags = [] }, index) => {
    const stamp = new Date(2022, 6, 20 - index).toISOString()
    return { id: title, format: 'rich', title, body: '', folder, tags, pinned: false, createdAt: stamp, updatedAt: stamp }
  })))
  renderApp()
}

const library = [
  { title: 'Soup', folder: 'Home', tags: ['food', 'winter'] },
  { title: 'Cake', folder: 'Home', tags: ['food'] },
  { title: 'Plan', folder: 'Work', tags: ['winter'] },
  { title: 'Loose' },
]

const filterButton = () => $<HTMLButtonElement>('.filter-button')
const panel = () => document.getElementById('filter-panel')
const open = () => click(filterButton())
const inPanel = (name: string | RegExp) => {
  const found = [...panel()!.querySelectorAll('button')].find((button) => {
    const label = button.getAttribute('aria-label') ?? button.textContent ?? ''
    return typeof name === 'string' ? label === name : name.test(label)
  })
  if (!found) throw new Error(`No ${name} in the panel`)
  return found
}
const menuItem = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent === name)!
const tag = (name: string) => inPanel(new RegExp(`^#${name}, `))
const chips = () => [...document.querySelectorAll<HTMLButtonElement>('.list-filters__chips button')]
const status = () => $('.list-filters__status').textContent
const focused = () => document.activeElement
const mouseDown = (element: Element) => {
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  act(() => { element.dispatchEvent(event) })
  return event
}

describe('the filter panel from 1024 px', () => {
  it('combines one folder with any number of tags, at once and with the panel open', () => {
    seed(library)
    expect(status()).toBe('4 notes, newest first')
    open()
    click(tag('food'))
    expect(rowTitles()).toEqual(['Soup', 'Cake'])
    click(tag('winter'))
    expect(rowTitles()).toEqual(['Soup'])
    expect(status()).toBe('1 of 4 notes, newest first')
    click(inPanel('Work, 1 note'))
    expect(rowTitles()).toEqual([])
    expect(document.body.textContent).toContain('Nothing matches.')
    expect(panel()).not.toBeNull()
    click(tag('food'))
    expect(rowTitles()).toEqual(['Plan'])
    click(inPanel('Unfiled, 1 note'))
    click(tag('winter'))
    expect(rowTitles()).toEqual(['Loose'])
  })

  it('counts the filters on the button and gives each a chip that removes only it', () => {
    seed(library)
    expect(filterButton().getAttribute('aria-label')).toBe('Filter')
    open()
    click(inPanel('Home, 2 notes'))
    click(tag('food'))
    click(tag('winter'))
    click(inPanel('Done'))
    expect(filterButton().getAttribute('aria-label')).toBe('Filter, 3 active')
    expect(chips().map((chip) => chip.getAttribute('aria-label'))).toEqual(['Remove filter Home', 'Remove filter #food', 'Remove filter #winter'])
    expect(chips()[0].hasAttribute('aria-pressed')).toBe(false)
    click(chips()[1])
    expect(rowTitles()).toEqual(['Soup'])
    expect(focused()).toBe(chips()[1])
    click(chips()[1])
    expect(focused()).toBe(chips()[0])
    click(chips()[0])
    expect(focused()).toBe(filterButton())
    expect(status()).toBe('4 notes, newest first')
  })

  it('clears the folder and tags with Clear all, leaving the search', () => {
    seed(library)
    type($<HTMLInputElement>('#search'), 'o')
    open()
    click(inPanel('Home, 2 notes'))
    click(tag('winter'))
    click(inPanel('Clear all'))
    expect(chips()).toEqual([])
    expect($<HTMLInputElement>('#search').value).toBe('o')
    expect(status()).toBe(`${rowTitles().length} of 4 notes, newest first`)
  })

  it('opens on the pressed folder and closes with Escape, Done or Close, keeping the filters', () => {
    seed(library)
    for (const close of [() => press(focused() as HTMLElement, 'Escape'), () => click(inPanel('Done')), () => click(inPanel('Close'))]) {
      open()
      expect(filterButton().getAttribute('aria-expanded')).toBe('true')
      expect(focused()!.getAttribute('aria-pressed')).toBe('true')
      close()
      expect(panel()).toBeNull()
      expect(focused()).toBe(filterButton())
    }
    open()
    click(tag('food'))
    click(inPanel('Done'))
    expect(rowTitles()).toEqual(['Soup', 'Cake'])
  })

  it('names each tag with its count, and closes from the Filter button with focus on it', () => {
    seed(library)
    open()
    expect(tag('food').getAttribute('aria-label')).toBe('#food, 2 notes')
    click(filterButton())
    expect(panel()).toBeNull()
    expect(focused()).toBe(filterButton())
  })

  it('says whether the search or the filters left nothing', () => {
    seed(library)
    type($<HTMLInputElement>('#search'), 'zzz')
    expect(buttonNamed('Clear search')).toBeTruthy()
    open()
    click(tag('food'))
    click(inPanel('Done'))
    expect(document.body.textContent).toContain('No notes fit these filters.')
    click(buttonNamed('Clear filters'))
    expect(rowTitles()).toHaveLength(4)
  })

  it('closes on a press outside: focus returns to Filter unless another control takes it', () => {
    seed(library)
    open()
    expect(mouseDown($('.list-filters__status')).defaultPrevented).toBe(true)
    expect(panel()).toBeNull()
    expect(focused()).toBe(filterButton())
    open()
    // A control keeps the browser's default, which moves focus on to it.
    expect(mouseDown($('#search')).defaultPrevented).toBe(false)
    expect(panel()).toBeNull()
  })

  it('closes when focus leaves it, without pulling focus back', () => {
    seed(library)
    open()
    act(() => $('#note-title').focus())
    expect(panel()).toBeNull()
    expect(focused()).toBe($('#note-title'))
  })

  it('finds a tag, and Escape empties that search before closing', () => {
    seed(library)
    open()
    const field = $<HTMLInputElement>('#tag-search')
    type(field, '#WIN')
    expect([...panel()!.querySelectorAll('.chip-name')].map((chip) => chip.textContent)).toEqual(['#winter'])
    act(() => field.focus())
    press(field, 'Escape')
    expect(field.value).toBe('')
    expect(panel()).not.toBeNull()
    press(field, 'Escape')
    expect(panel()).toBeNull()
  })

  it('offers New folder with nothing to filter yet, and Escape in its form keeps the panel', () => {
    renderApp()
    open()
    click(inPanel('New folder'))
    press($('.folder-form input'), 'Escape')
    expect(document.querySelector('.folder-form')).toBeNull()
    expect(panel()).not.toBeNull()
    expect(focused()).toBe(inPanel('New folder'))
  })

  it('stays open behind the folder deletion dialog and lands on All notes', () => {
    seed(library)
    open()
    click(inPanel('Work, 1 note'))
    click(inPanel('Work: rename or delete'))
    click(menuItem('Delete folder'))
    press(document.querySelector<HTMLElement>('dialog button')!, 'Escape')
    mouseDown(document.querySelector('dialog')!)
    expect(panel()).not.toBeNull()
    click([...document.querySelectorAll<HTMLButtonElement>('dialog button')].find((button) => button.textContent === 'Delete folder')!)
    expect(focused()).toBe(inPanel('All notes, 4 notes'))
    expect(chips()).toEqual([])
  })

  it('moves through a folder\'s menu by keyboard, and Escape closes only the menu', () => {
    seed(library)
    open()
    const trigger = inPanel('Work: rename or delete')
    act(() => trigger.focus())
    press(trigger, 'ArrowUp')
    expect(focused()).toBe(menuItem('Delete folder'))
    press(focused() as HTMLElement, 'ArrowDown')
    expect(focused()).toBe(menuItem('Rename folder'))
    press(focused() as HTMLElement, 'Escape')
    expect(document.querySelector('[role="menu"]')).toBeNull()
    expect(focused()).toBe(trigger)
    expect(panel()).not.toBeNull()
  })

  it('keeps the note that opened by default, with its typing, when a filter hides it', () => {
    seed(library)
    const title = () => $<HTMLTextAreaElement>('#note-title')
    expect(title().value).toBe('Soup')
    const field = $<HTMLInputElement>('.tags-field input')
    type(field, 'half typed')
    open()
    click(inPanel('Work, 1 note'))
    expect(rowTitles()).toEqual(['Plan'])
    expect(title().value).toBe('Soup')
    expect(field.value).toBe('half typed')
    type($<HTMLInputElement>('#search'), 'zzz')
    expect(title().value).toBe('Soup')
  })

  it('drops a tag filter once its last note loses the tag', () => {
    seed([{ title: 'Only', tags: ['solo'] }, { title: 'Other' }])
    open()
    click(tag('solo'))
    click(inPanel('Done'))
    const field = $<HTMLInputElement>('.tags-field input')
    type(field, '')
    press(field, 'Enter')
    expect(chips()).toEqual([])
    expect(rowTitles()).toEqual(['Only', 'Other'])
    expect(status()).toBe('2 notes, newest first')
  })

  it('puts a new note into the folder shown, clearing the search and tags', () => {
    seed(library)
    open()
    click(inPanel('Home, 2 notes'))
    click(tag('winter'))
    type($<HTMLInputElement>('#search'), 'zzz')
    newNote('New')
    expect(rowTitles()).toEqual(['New', 'Soup', 'Cake'])
    expect(chips().map((chip) => chip.textContent)).toEqual(['Home'])
    expect($<HTMLInputElement>('#search').value).toBe('')
  })

  it('keeps the same filters and typed search across 1024 px, with the panel or the sheet open', () => {
    let wide = true
    const listeners = new Set<() => void>()
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() { return query === '(width >= 1024px)' && wide },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }))
    const resize = (next: boolean) => act(() => { wide = next; listeners.forEach((listener) => listener()) })
    seed(library)
    open()
    click(tag('food'))
    type($<HTMLInputElement>('#search'), 'so')
    resize(false)
    expect(panel()).toBeNull()
    openFind()
    expect($<HTMLInputElement>('#sheet-search').value).toBe('so')
    expect(buttonNamed(/^#food,/).getAttribute('aria-pressed')).toBe('true')
    click(buttonNamed(/^#winter,/))
    resize(true)
    expect(document.querySelector('dialog')).toBeNull()
    expect($<HTMLInputElement>('#search').value).toBe('so')
    expect(chips().map((chip) => chip.textContent)).toEqual(['#food', '#winter'])
    expect(rowTitles()).toEqual(['Soup'])
    // The sheet stays closed when the window narrows again.
    resize(false)
    expect(document.querySelector('dialog')).toBeNull()
  })
})

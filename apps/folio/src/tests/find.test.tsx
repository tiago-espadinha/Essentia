import { describe, expect, it, vi } from 'vitest'
import { FOLDERS_KEY, NOTES_KEY } from '../data/storage'
import { createNote, type Note } from '../domain/notes'
import { $, buttonNamed, click, openFind, renderApp, rowNamed, rowTitles, setupApp, type } from './testing'

setupApp()
// jsdom has no dialog closing.
HTMLDialogElement.prototype.close = function () { this.open = false }

const note = (id: string, title: string, fields: Partial<Note> = {}): Note => ({
  ...createNote(new Date(`2023-04-0${id}T10:00:00Z`), id),
  title,
  ...fields,
})

// Trip and Books are pinned; newest first: Books, Trip, Plan.
function seed() {
  localStorage.setItem(NOTES_KEY, JSON.stringify([
    note('1', 'Plan', { folder: 'Work', tags: ['q2'] }),
    note('2', 'Trip', { folder: 'Home', tags: ['q2'], pinned: true }),
    note('3', 'Books', { pinned: true }),
  ]))
}

const phone = () => vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query === '(width < 768px)',
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}))

const findButton = () => $<HTMLButtonElement>('#find-button')
const sheet = () => document.querySelector('dialog')
const titleNote = () => $('.title-note').textContent
const badge = () => findButton().querySelector('.ui-filter-count')?.textContent ?? null
const fold = () => $<HTMLButtonElement>('.group-head__fold')
const pinnedList = () => fold().closest('.group-head')!.nextElementSibling as HTMLElement

describe('the Find sheet below 1024 px', () => {
  it('holds the search, folders and tags, and Done returns focus to Find', () => {
    seed()
    renderApp()
    expect(sheet()).toBeNull()
    openFind()
    expect([...sheet()!.querySelectorAll('h2')].map((heading) => heading.textContent)).toEqual(['Find', 'Folders', 'Tags'])
    // Not the search field, which would raise a phone's keyboard.
    expect(document.activeElement).toBe(buttonNamed('All notes, 3 notes'))
    click(buttonNamed('Done'))
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(findButton())
  })

  it('counts and names the filters in use, and Clear all resets them with the sheet open', () => {
    seed()
    renderApp()
    expect([badge(), titleNote()]).toEqual([null, 'All notes'])
    openFind()
    click(buttonNamed('Home, 1 note'))
    click(buttonNamed(/^#q2,/))
    type($<HTMLInputElement>('#sheet-search'), 'tri')
    expect(badge()).toBe(', 3 active')
    click(buttonNamed('Done'))
    expect(titleNote()).toBe('Showing Home and #q2 and “tri”')
    expect(rowTitles()).toEqual(['Trip'])
    openFind()
    click(buttonNamed('Clear all'))
    expect(sheet()).not.toBeNull()
    expect($<HTMLInputElement>('#sheet-search').value).toBe('')
    expect([badge(), titleNote()]).toEqual([null, 'All notes'])
  })

  it('clears the filters from above the list, leaving focus on Find', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    click(buttonNamed('Done'))
    click(buttonNamed('Clear filters'))
    expect(rowTitles()).toEqual(['Books', 'Trip', 'Plan'])
    expect(titleNote()).toBe('All notes')
    expect(document.activeElement).toBe(findButton())
    expect(buttonNamed('Clear filters', { optional: true })).toBeNull()
  })

  it('offers one Clear button when nothing matches', () => {
    seed()
    renderApp()
    openFind()
    type($<HTMLInputElement>('#sheet-search'), 'zzz')
    click(buttonNamed('Done'))
    expect(buttonNamed('Clear filters', { optional: true })).toBeNull()
    expect(buttonNamed('Clear search')).toBeTruthy()
  })

  it('is offered with an empty library, for its folders', () => {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify([]))
    renderApp()
    openFind()
    expect(buttonNamed('New folder')).toBeTruthy()
  })
})

describe('the Pinned group on a phone', () => {
  it('starts open, says whether it is, and folds its notes away', () => {
    phone()
    seed()
    renderApp()
    expect(fold().textContent).toBe('Pinned · 2')
    expect(fold().getAttribute('aria-expanded')).toBe('true')
    expect(pinnedList().hidden).toBe(false)
    click(fold())
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    expect(pinnedList().hidden).toBe(true)
  })

  it('keeps focus on its heading when the note gone back from is folded away', () => {
    phone()
    seed()
    renderApp()
    click(fold())
    click($('.ui-search-trigger'))
    type($<HTMLInputElement>('dialog input'), 'Trip')
    click($('dialog button[role="option"]'))
    click(buttonNamed('Back to Recent'))
    expect(rowNamed('Trip').closest('[hidden]')).not.toBeNull()
    expect(document.activeElement).toBe(fold())
  })

  it('shows the list when Find is used from the open note', () => {
    phone()
    seed()
    renderApp()
    click(rowNamed('Plan'))
    expect($('main').dataset.view).toBe('editor')
    openFind()
    expect($('main').dataset.view).toBe('list')
  })

  it('does not fold on a wider screen', () => {
    seed()
    renderApp()
    expect(document.querySelector('.group-head__fold')).toBeNull()
  })
})

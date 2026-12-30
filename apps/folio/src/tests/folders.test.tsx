import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { FOLDERS_KEY, NOTES_KEY } from '../data/storage'
import { createNote, type Note } from '../domain/notes'
import { $, buttonNamed, click, newNote, press, renderApp, rowTitles, savedNotes, setupApp, type, noteAction, openFind } from './testing'

// jsdom has no dialog closing.
HTMLDialogElement.prototype.close = function () { this.open = false }

const note = (id: string, title: string, fields: Partial<Note> = {}): Note => ({
  ...createNote(new Date(`2023-04-0${id}T10:00:00Z`), id),
  title,
  ...fields,
})

// Newest first: Trip (Home), Plan (Work, #q2), Loose (unfiled, #q2).
function seed(folders?: string[]) {
  localStorage.setItem(NOTES_KEY, JSON.stringify([
    note('1', 'Loose', { tags: ['q2'] }),
    note('2', 'Plan', { folder: 'Work', tags: ['q2'] }),
    note('3', 'Trip', { folder: 'Home' }),
  ]))
  if (folders) localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders))
}

const folderButtons = () => [...document.querySelectorAll('.folder-button')]
const pressed = () => folderButtons().find((button) => button.getAttribute('aria-pressed') === 'true')?.getAttribute('aria-label')
const filterNote = () => $('.title-note').textContent

/** The dialog on top: a folder's deletion opens over the Find sheet. */
const topDialog = () => [...document.querySelectorAll('dialog')].at(-1)!

describe('the folders in the Find sheet', () => {
  setupApp()

  it('lists All notes, then every folder with its count, Unfiled last, above the tags', () => {
    seed(['Empty'])
    renderApp()
    openFind()
    expect(folderButtons().map((button) => button.getAttribute('aria-label'))).toEqual([
      'All notes, 3 notes',
      'Empty, 0 notes',
      'Home, 1 note',
      'Work, 1 note',
      'Unfiled, 1 note',
    ])
    expect(pressed()).toBe('All notes, 3 notes')
    const headings = [...document.querySelectorAll('.find-filters h2')].map((heading) => heading.textContent)
    expect(headings).toEqual(['Folders', 'Tags'])
  })

  it('shows only the notes of the chosen folder, or the unfiled ones', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    expect(rowTitles()).toEqual(['Plan'])
    expect(filterNote()).toBe('Showing Work')
    click(buttonNamed('Unfiled, 1 note'))
    expect(rowTitles()).toEqual(['Loose'])
    click(buttonNamed('All notes, 3 notes'))
    expect(rowTitles()).toEqual(['Trip', 'Plan', 'Loose'])
  })

  it('combines the folder with the tag and the search', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed(/^#q2,/))
    expect(rowTitles()).toEqual(['Plan', 'Loose'])
    click(buttonNamed('Work, 1 note'))
    expect(rowTitles()).toEqual(['Plan'])
    type($<HTMLInputElement>('#sheet-search'), 'loose')
    expect(rowTitles()).toEqual([])
    click(buttonNamed(/^#q2,/))
    expect(rowTitles()).toEqual([])
    click(buttonNamed('All notes, 3 notes'))
    expect(rowTitles()).toEqual(['Loose'])
  })

  it('says a folder is empty and offers a new note in it', () => {
    seed(['Empty'])
    renderApp()
    openFind()
    click(buttonNamed('Empty, 0 notes'))
    expect($('.list-pane .empty__title').textContent).toBe('No notes in this folder.')
    click(buttonNamed('New note'))
    expect(savedNotes()[0].folder).toBe('Empty')
    expect(rowTitles()).toEqual(['Untitled'])
  })

  it('files a new note into the folder shown, clearing only the search and tag', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    click(buttonNamed(/^#q2,/))
    newNote('Idea')
    expect(savedNotes()[0]).toMatchObject({ title: 'Idea', folder: 'Work', tags: [] })
    expect(pressed()).toBe('Work, 2 notes')
    expect(rowTitles()).toEqual(['Idea', 'Plan'])
  })

  it('files a new note as unfiled from Unfiled and from All notes', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Unfiled, 1 note'))
    click(buttonNamed('New note'))
    click(buttonNamed('All notes, 4 notes'))
    click(buttonNamed('New note'))
    expect(savedNotes().slice(0, 2).map((saved: Note) => saved.folder)).toEqual(['', ''])
  })

  it('offers kept folders before there are notes', () => {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(['Empty']))
    renderApp()
    openFind()
    expect(buttonNamed('Empty, 0 notes')).toBeTruthy()
  })

  it('opens a note found by the header search even from another folder', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Home, 1 note'))
    click(buttonNamed('Done'))
    click($('.ui-search-trigger'))
    type($<HTMLInputElement>('dialog input'), 'Plan')
    click($('dialog button[role="option"]'))
    expect(filterNote()).toBe('All notes')
    expect(rowTitles()).toContain('Plan')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Plan')
  })

  it('drops a folder filter once the folder is gone', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Home, 1 note'))
    noteAction('Delete')
    expect(pressed()).toBe('All notes, 2 notes')
    expect(rowTitles()).toEqual(['Plan', 'Loose'])
  })
})

const folderAction = (folder: string, action: string) => noteAction(action, `${folder}: rename or delete`)
const nameField = () => $<HTMLInputElement>('.folder-form input')
const submit = () => click(buttonNamed(/^(Add|Rename)$/))
const keptFolders = () => JSON.parse(localStorage.getItem(FOLDERS_KEY) ?? '[]')
const errorOf = (field: HTMLInputElement) => document.getElementById(field.getAttribute('aria-describedby') ?? '')?.textContent

describe('creating, renaming and deleting folders', () => {
  setupApp()

  it('creates an empty folder, shows it and moves focus to it', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('New folder'))
    expect(document.activeElement).toBe(nameField())
    type(nameField(), '  Garden   plans ')
    submit()
    expect(keptFolders()).toContain('Garden plans')
    expect(pressed()).toBe('Garden plans, 0 notes')
    expect(document.activeElement).toBe(buttonNamed('Garden plans, 0 notes'))
    expect($('[role="status"]:not(:empty)').textContent).toBe('Added the folder “Garden plans”.')
  })

  it('picks an existing folder for a name it already has, in any case', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('New folder'))
    type(nameField(), 'work')
    submit()
    expect(folderButtons()).toHaveLength(4)
    expect(pressed()).toBe('Work, 1 note')
  })

  it('refuses a blank or overlong name inline, until it is fixed', () => {
    renderApp()
    openFind()
    click(buttonNamed('New folder'))
    submit()
    expect(nameField().getAttribute('aria-invalid')).toBe('true')
    expect(errorOf(nameField())).toBe('Give the folder a name.')
    type(nameField(), 'a'.repeat(101))
    expect(nameField().getAttribute('aria-invalid')).toBeNull()
    submit()
    expect(errorOf(nameField())).toBe('Use 100 characters or fewer.')
    expect(localStorage.getItem(FOLDERS_KEY)).toBeNull()
  })

  it('cancels with Escape, returning focus to New folder', () => {
    renderApp()
    openFind()
    click(buttonNamed('New folder'))
    type(nameField(), 'Draft')
    press(nameField(), 'Escape')
    expect(document.querySelector('.folder-form')).toBeNull()
    expect(document.activeElement).toBe(buttonNamed('New folder'))
    expect(localStorage.getItem(FOLDERS_KEY)).toBeNull()
  })

  it('gives each named folder a menu, but not All notes or Unfiled', () => {
    seed(['Empty'])
    renderApp()
    openFind()
    expect([...document.querySelectorAll('.more-menu__trigger[id^="folder-menu-"]')].map((button) => button.getAttribute('aria-label'))).toEqual([
      'Empty: rename or delete',
      'Home: rename or delete',
      'Work: rename or delete',
    ])
  })

  it('renames a folder that is not shown, keeping the filter and the open note', () => {
    seed()
    renderApp()
    openFind()
    // Trip is open by default; refiling Plan redates it past Trip.
    folderAction('Work', 'Rename folder')
    type(nameField(), 'Jobs')
    submit()
    expect(pressed()).toBe('All notes, 3 notes')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Trip')
    expect(document.activeElement).toBe(buttonNamed('Jobs, 1 note'))
  })

  it('deletes a folder that is not shown, keeping the filter and the open note', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Home, 1 note'))
    folderAction('Work', 'Delete folder')
    click(topDialog().querySelector<HTMLElement>('.button-primary')!)
    expect(pressed()).toBe('Home, 1 note')
    expect(rowTitles()).toEqual(['Trip'])
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Trip')
    expect(document.activeElement).toBe(buttonNamed('All notes, 3 notes'))
  })

  it('returns focus to the folder\'s menu when a rename or deletion is cancelled', () => {
    seed(['Old ideas'])
    renderApp()
    openFind()
    const menu = () => buttonNamed('Old ideas: rename or delete')
    folderAction('Old ideas', 'Rename folder')
    expect(document.activeElement).toBe(nameField())
    click(buttonNamed('Cancel'))
    expect(document.activeElement).toBe(menu())
    folderAction('Old ideas', 'Rename folder')
    press(nameField(), 'Escape')
    expect(document.activeElement).toBe(menu())
    folderAction('Old ideas', 'Delete folder')
    click(buttonNamed('Cancel'))
    expect(document.activeElement).toBe(menu())
  })

  it('renames a folder with its notes, keeping it shown and their tags as they were', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    folderAction('Work', 'Rename folder')
    expect(nameField().value).toBe('Work')
    type(nameField(), 'Jobs')
    submit()
    expect(pressed()).toBe('Jobs, 1 note')
    expect(rowTitles()).toEqual(['Plan'])
    expect(savedNotes().find((saved: Note) => saved.title === 'Plan')).toMatchObject({ folder: 'Jobs', tags: ['q2'] })
    expect(document.activeElement).toBe(buttonNamed('Jobs, 1 note'))
  })

  it('changes nothing when the name is submitted unchanged', () => {
    seed()
    renderApp()
    openFind()
    const before = localStorage.getItem(NOTES_KEY)
    click(buttonNamed('Work, 1 note'))
    folderAction('Work', 'Rename folder')
    submit()
    expect(localStorage.getItem(NOTES_KEY)).toBe(before)
    expect(pressed()).toBe('Work, 1 note')
  })

  it('refuses renaming onto another folder, but allows a change of case', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    folderAction('Work', 'Rename folder')
    type(nameField(), 'HOME')
    submit()
    expect(errorOf(nameField())).toBe('Another folder has this name.')
    type(nameField(), 'WORK')
    submit()
    expect(pressed()).toBe('WORK, 1 note')
  })

  it('asks before deleting a folder, then unfiles its notes and deletes none', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Work, 1 note'))
    folderAction('Work', 'Delete folder')
    expect(topDialog().textContent).toContain('Delete “Work”?')
    expect(topDialog().textContent).toContain('Its one note moves to Unfiled. No note is deleted.')
    click(buttonNamed('Cancel'))
    expect(document.querySelectorAll('dialog')).toHaveLength(1)
    expect(pressed()).toBe('Work, 1 note')

    folderAction('Work', 'Delete folder')
    click(topDialog().querySelector<HTMLElement>('.button-primary')!)
    expect(savedNotes()).toHaveLength(3)
    expect(savedNotes().find((saved: Note) => saved.title === 'Plan')).toMatchObject({ folder: '', tags: ['q2'] })
    expect(folderButtons().map((button) => button.getAttribute('aria-label'))).toEqual(['All notes, 3 notes', 'Home, 1 note', 'Unfiled, 2 notes'])
    expect(document.activeElement).toBe(buttonNamed('All notes, 3 notes'))
  })

  it('says when a folder to delete holds no notes', () => {
    seed(['Empty'])
    renderApp()
    openFind()
    click(buttonNamed('Empty, 0 notes'))
    folderAction('Empty', 'Delete folder')
    expect(topDialog().textContent).toContain('It holds no notes.')
    click(topDialog().querySelector<HTMLElement>('.button-primary')!)
    expect(keptFolders()).not.toContain('Empty')
  })
})

const picker = () => $<HTMLSelectElement>('.folder-field select')

function choose(value: string) {
  const select = picker()
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

const chooseNew = () => choose([...picker().options].find((option) => option.text === 'New folder…')!.value)
const savedFolder = (title: string) => savedNotes().find((saved: Note) => saved.title === title).folder

describe('moving a note to a folder', () => {
  setupApp()

  it('offers Unfiled, every folder and a new one, on the open note\'s folder', () => {
    seed(['Empty'])
    renderApp()
    expect([...picker().options].map((option) => option.text)).toEqual(['Unfiled', 'Empty', 'Home', 'Work', 'New folder…'])
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Trip')
    expect(picker().value).toBe('Home')
  })

  it('moves the note to an existing folder or to Unfiled, updating the counts', () => {
    seed()
    renderApp()
    openFind()
    choose('Work')
    expect(savedFolder('Trip')).toBe('Work')
    expect(buttonNamed('Work, 2 notes')).toBeTruthy()
    expect($('[role="status"]:not(:empty)').textContent).toBe('Moved to “Work”.')
    choose('')
    expect(savedFolder('Trip')).toBe('')
    expect(buttonNamed('Unfiled, 2 notes')).toBeTruthy()
  })

  it('keeps the note open when it leaves the folder shown', () => {
    seed()
    renderApp()
    openFind()
    click(buttonNamed('Home, 1 note'))
    choose('Work')
    expect(rowTitles()).toEqual([])
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Trip')
    expect(picker().value).toBe('Work')
  })

  it('moves the note to a new folder named on the spot, and focus returns to the picker', () => {
    seed()
    renderApp()
    chooseNew()
    expect(document.activeElement).toBe(nameField())
    type(nameField(), 'Garden')
    submit()
    expect(savedFolder('Trip')).toBe('Garden')
    expect(keptFolders()).toContain('Garden')
    expect(document.activeElement).toBe(picker())
    expect(picker().value).toBe('Garden')
  })

  it('reuses an existing folder for a new name in another case', () => {
    seed()
    renderApp()
    openFind()
    chooseNew()
    type(nameField(), 'WORK')
    submit()
    expect(savedFolder('Trip')).toBe('Work')
    expect(folderButtons()).toHaveLength(4)
  })

  it('leaves the note alone when named into the folder it is in', () => {
    seed()
    renderApp()
    const before = localStorage.getItem(NOTES_KEY)
    chooseNew()
    type(nameField(), 'home')
    submit()
    expect(localStorage.getItem(NOTES_KEY)).toBe(before)
  })

  it('refuses a blank name, and Escape leaves the note where it was', () => {
    seed()
    renderApp()
    chooseNew()
    submit()
    expect(errorOf(nameField())).toBe('Give the folder a name.')
    press(nameField(), 'Escape')
    expect(document.activeElement).toBe(picker())
    expect(savedFolder('Trip')).toBe('Home')
  })
})

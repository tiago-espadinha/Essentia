import { beforeEach, describe, expect, it, vi } from 'vitest'
import { $, buttonNamed, click, newNote, renderApp, setupApp, unmount, rowNamed, noteAction } from './testing'

setupApp()

describe('one pane at a time on a phone', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(width < 768px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  })

  const view = () => $('main').dataset.view

  function renderAgain() {
    unmount()
    renderApp()
  }

  it('starts on the list, even with notes saved', () => {
    renderApp()
    newNote('A')
    renderAgain()
    expect(view()).toBe('list')
  })

  it('opens a note in the editor with its title focused', () => {
    renderApp()
    newNote('A')
    newNote('B')
    click(buttonNamed('Back to Recent'))
    click(rowNamed('A'))
    expect(view()).toBe('editor')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('A')
    expect(document.activeElement).toBe($('#note-title'))
  })

  it('goes back to the list with focus on the note that was open', () => {
    renderApp()
    newNote('A')
    newNote('B')
    click(buttonNamed('Back to Recent'))
    click(rowNamed('A'))
    click(buttonNamed('Back to Recent'))
    expect(view()).toBe('list')
    expect(document.activeElement).toBe(rowNamed('A'))
  })

  it('opens a new note straight in the editor', () => {
    renderApp()
    click(buttonNamed('New note'))
    expect(view()).toBe('editor')
    expect(document.activeElement).toBe($('#note-title'))
  })

  it('returns to the list after a delete, on the next note', () => {
    renderApp()
    newNote('A')
    newNote('B')
    noteAction('Delete')
    expect(view()).toBe('list')
    expect(document.activeElement).toBe(rowNamed('A'))
  })
  it('offers the create pill on the list only, and focuses it once the last note goes', () => {
    const app = renderApp()
    expect(app.querySelector('.ui-create-pill')).not.toBeNull()
    newNote('A')
    expect(app.querySelector('.ui-create-pill')).toBeNull()
    noteAction('Delete')
    expect(view()).toBe('list')
    expect(document.activeElement).toBe($('.ui-create-pill'))
  })

  it('reopens a restored note in the editor with its title focused', () => {
    renderApp()
    newNote('A')
    noteAction('Delete')
    click(buttonNamed('Undo'))
    expect(view()).toBe('editor')
    expect(document.activeElement).toBe($('#note-title'))
  })
})

describe('opening a note on a wider screen', () => {
  it('leaves focus on the row, since the list stays in view', () => {
    renderApp()
    newNote('A')
    newNote('B')
    const row = rowNamed('A')
    row.focus()
    click(row)
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('A')
    expect(document.activeElement).toBe(row)
  })
})

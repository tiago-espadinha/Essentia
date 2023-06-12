import { beforeEach, describe, expect, it, vi } from 'vitest'
import { $, buttonNamed, click, newNote, renderApp, rowTitles, setupApp, type, unmount, rowNamed } from './testing'

setupApp()

function filterToggle() {
  return buttonNamed('Filter')
}

describe('the Filter bar (the Library below 1024 px)', () => {
  it('starts closed and opens on Filter', () => {
    renderApp()
    newNote('A')
    expect(filterToggle().getAttribute('aria-expanded')).toBe('false')
    expect($('#library').hasAttribute('data-open')).toBe(false)
    click(filterToggle())
    expect(filterToggle().getAttribute('aria-expanded')).toBe('true')
    expect($('#library').hasAttribute('data-open')).toBe(true)
  })

  it('stays open while a filter is active, and closing clears it', () => {
    renderApp()
    newNote('Apple')
    newNote('Pear')
    click(filterToggle())
    type($<HTMLInputElement>('#search'), 'app')
    expect(rowTitles()).toEqual(['Apple'])
    click(filterToggle())
    expect($('#library').hasAttribute('data-open')).toBe(false)
    expect($<HTMLInputElement>('#search').value).toBe('')
    expect(rowTitles()).toEqual(['Pear', 'Apple'])
  })

  it('is not offered before there are notes', () => {
    renderApp()
    expect(() => filterToggle()).toThrow()
  })
})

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
    click(buttonNamed('Notes'))
    click(rowNamed('A'))
    expect(view()).toBe('editor')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('A')
    expect(document.activeElement).toBe($('#note-title'))
  })

  it('goes back to the list with focus on the note that was open', () => {
    renderApp()
    newNote('A')
    newNote('B')
    click(buttonNamed('Notes'))
    click(rowNamed('A'))
    click(buttonNamed('Notes'))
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
    click(buttonNamed('Delete'))
    expect(view()).toBe('list')
    expect(document.activeElement).toBe(rowNamed('A'))
  })
  it('offers the create pill on the list only, and focuses it once the last note goes', () => {
    const app = renderApp()
    expect(app.querySelector('.ui-create-pill')).not.toBeNull()
    newNote('A')
    expect(app.querySelector('.ui-create-pill')).toBeNull()
    click(buttonNamed('Delete'))
    expect(view()).toBe('list')
    expect(document.activeElement).toBe($('.ui-create-pill'))
  })

  it('reopens a restored note in the editor with its title focused', () => {
    renderApp()
    newNote('A')
    click(buttonNamed('Delete'))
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

describe('hiding the folder sidebar from 1024 px', () => {
  const toggle = () => $<HTMLButtonElement>('.sidebar-toggle')
  const hidden = () => $('main').dataset.sidebar === 'hidden'

  it('hides and restores the sidebar, keeping focus on the toggle', () => {
    renderApp()
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(toggle().getAttribute('aria-controls')!)).toBe($('#library'))
    toggle().focus()
    click(toggle())
    expect(hidden()).toBe(true)
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle())
    click(toggle())
    expect(hidden()).toBe(false)
    expect(document.activeElement).toBe(toggle())
  })

  it('remembers the choice on this device', () => {
    renderApp()
    click(toggle())
    expect(localStorage.getItem('essentia-folio-sidebar')).toBe('hidden')
    unmount()
    renderApp()
    expect(hidden()).toBe(true)
    click(toggle())
    unmount()
    renderApp()
    expect(hidden()).toBe(false)
  })

  it('shows the sidebar when the stored choice is unknown or storage refuses', () => {
    localStorage.setItem('essentia-folio-sidebar', 'sideways')
    renderApp()
    expect(hidden()).toBe(false)
    unmount()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError')
    })
    renderApp()
    expect(hidden()).toBe(false)
    click(toggle())
    expect(hidden()).toBe(true)
  })

  it('keeps a folder filter while the sidebar is hidden', () => {
    renderApp()
    newNote('A')
    click(buttonNamed('New folder'))
    type($<HTMLInputElement>('.folder-form input'), 'Work')
    click(buttonNamed('Add'))
    newNote('B')
    click(toggle())
    expect(rowTitles()).toEqual(['B'])
  })
})

import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  $,
  blur,
  buttonNamed,
  click,
  newNote,
  renderApp,
  rowTitles,
  savedNotes,
  setupApp,
  openFind,
  type,
  unmount,
  writeBody,
  noteAction,
} from './testing'

setupApp()

describe('first use', () => {
  it('shows the empty library with one way to start', () => {
    const app = renderApp()
    expect(app.querySelector('.empty__title')?.textContent).toBe('No notes yet.')
    expect([...app.querySelectorAll('button')].filter((b) => b.textContent?.includes('New note'))).toHaveLength(1)
    expect(app.querySelector('.editor')).toBeNull()
  })

  it('keeps Language and Accent in the account panel without a Supabase project', () => {
    const app = renderApp()
    click(app.querySelector<HTMLButtonElement>('#account-button')!)
    expect(app.querySelector('dialog')?.textContent).toContain('Account unavailable in this build.')
    expect([...app.querySelectorAll('dialog label')].map((label) => label.textContent)).toEqual(['Light', 'Dark', 'Match system', 'Language'])
    expect([...app.querySelectorAll('dialog button[aria-pressed]')].map((button) => button.textContent)).toEqual(['Cobalt', 'Terracotta', 'Violet'])
  })
})

describe('creating notes', () => {
  it('adds a blank note at the top, opens it and focuses the title', () => {
    renderApp()
    newNote('First')
    newNote()
    expect(rowTitles()).toEqual(['Untitled', 'First'])
    expect(document.activeElement).toBe($('#note-title'))
    expect($('.note-row[aria-current="true"]').textContent).toContain('Untitled')
    expect(savedNotes()).toHaveLength(2)
  })
})

describe('editing notes', () => {
  it('saves the title, body and tags, and restores them after a reload', () => {
    renderApp()
    newNote('Roadmap')
    writeBody('<h2>Phase one</h2><p>Keep it calm.</p>')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'Work, #planning, work')
    blur(tags)
    expect(tags.value).toBe('work, planning')

    unmount()
    renderApp()
    expect(rowTitles()).toEqual(['Roadmap'])
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Roadmap')
    expect($('.editor__body').innerHTML).toBe('<h2>Phase one</h2><p>Keep it calm.</p>')
    expect($<HTMLInputElement>('.tags-field__input').value).toBe('work, planning')
    expect($('.note-row__words').textContent).toBe('5')
  })

  it('moves from the title to the body on Enter, and saves tags on Enter', () => {
    renderApp()
    newNote('Plan')
    const title = $<HTMLTextAreaElement>('#note-title')
    act(() => title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(document.activeElement).toBe($('.editor__body'))
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'Work')
    act(() => tags.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(savedNotes()[0].tags).toEqual(['work'])
  })

  it('keeps a title on one line', () => {
    renderApp()
    newNote('one\ntwo')
    expect(savedNotes()[0].title).toBe('one two')
  })

  it('sanitizes the body before saving it', () => {
    renderApp()
    newNote('x')
    writeBody('<p onclick="alert(1)">Hi</p><img src="x" onerror="alert(1)">')
    expect(savedNotes()[0].body).toBe('<p>Hi</p>')
  })

  it('counts words and characters as you write', () => {
    renderApp()
    newNote('x')
    writeBody('<p>three small words</p>')
    expect($('.editor__meta').textContent).toContain('3 words · 17 characters')
  })

  it('opens another note from the list', () => {
    renderApp()
    newNote('First')
    newNote('Second')
    click(buttonNamed(/^First/))
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('First')
  })
})

describe('deleting notes', () => {
  it('removes the note and opens the next one, then the previous one', () => {
    renderApp()
    newNote('A')
    newNote('B')
    newNote('C')
    click(buttonNamed(/^B/))
    noteAction('Delete')
    expect(rowTitles()).toEqual(['C', 'A'])
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('A')
    noteAction('Delete')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('C')
    noteAction('Delete')
    expect($('.empty__title').textContent).toBe('No notes yet.')
    expect(savedNotes()).toEqual([])
  })
})

describe('undoing a delete', () => {
  const announced = () => $('[role="status"]').textContent
  const strip = () => document.querySelector('.undo')?.textContent ?? ''

  it('names the deleted note in a status region that was already there', () => {
    renderApp()
    newNote('Groceries')
    const region = $('[role="status"]')
    expect(region.textContent).toBe('')
    noteAction('Delete')
    expect($('[role="status"]')).toBe(region)
    expect(announced()).toBe('Deleted “Groceries”.')
    expect(strip()).toBe('Deleted “Groceries”.Undo')
  })

  it('calls an untitled note Untitled', () => {
    renderApp()
    newNote()
    noteAction('Delete')
    expect(announced()).toBe('Deleted “Untitled”.')
  })

  it('brings the note back unchanged, reopened, and keeps it after a reload', () => {
    renderApp()
    newNote('Other')
    newNote('Sourdough')
    writeBody('<p>Feed it daily.</p>')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'baking, home')
    blur(tags)
    click(buttonNamed('Pin'))
    const before = savedNotes().find((note: { title: string }) => note.title === 'Sourdough')
    expect(before).toMatchObject({ body: '<p>Feed it daily.</p>', tags: ['baking', 'home'], pinned: true })

    noteAction('Delete')
    expect(rowTitles()).toEqual(['Other'])
    click(buttonNamed('Undo'))

    expect(savedNotes()).toContainEqual(before)
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Sourdough')
    expect(document.activeElement).toBe($('#note-title'))
    expect(announced()).toBe('')
    expect(strip()).toBe('')

    unmount()
    renderApp()
    expect(rowTitles()).toEqual(['Sourdough', 'Other'])
    expect(savedNotes()).toContainEqual(before)
  })

  it('puts the note back in its place in the list', () => {
    const day = (d: number) => `2022-07-0${d}T10:00:00.000Z`
    const note = (id: string, d: number) => ({
      id, title: id, body: '', tags: [], pinned: false, createdAt: day(d), updatedAt: day(d),
    })
    localStorage.setItem('essentia-folio-notes', JSON.stringify([note('Newest', 3), note('Oldest', 1), note('Middle', 2)]))
    renderApp()
    click(buttonNamed(/^Middle/))
    noteAction('Delete')
    click(buttonNamed('Undo'))
    expect(rowTitles()).toEqual(['Newest', 'Middle', 'Oldest'])
  })

  it('clears a search that would hide the restored note', () => {
    renderApp()
    openFind()
    newNote('Apple')
    newNote('Banana')
    noteAction('Delete')
    type($<HTMLInputElement>('#sheet-search'), 'apple')
    click(buttonNamed('Undo'))
    expect($<HTMLInputElement>('#sheet-search').value).toBe('')
    expect(rowTitles()).toEqual(['Banana', 'Apple'])
    expect(buttonNamed(/^Banana/).getAttribute('aria-current')).toBe('true')
  })

  it('brings back the tag of a note whose tag filter lapsed', () => {
    renderApp()
    newNote('Other')
    newNote('Chores')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'home')
    blur(tags)
    openFind()
    click(buttonNamed(/^#home,/))
    noteAction('Delete')
    expect(() => buttonNamed(/^#home,/)).toThrow()

    click(buttonNamed('Undo'))
    expect(rowTitles()).toEqual(['Chores', 'Other'])
    expect(buttonNamed(/^#home,/).getAttribute('aria-pressed')).toBe('false')
  })

  it('offers undo only for the latest delete', () => {
    renderApp()
    newNote('One')
    newNote('Two')
    noteAction('Delete')
    noteAction('Delete')
    expect(announced()).toBe('Deleted “One”.')
    click(buttonNamed('Undo'))
    expect(rowTitles()).toEqual(['One'])
  })

  it('does not keep the undo after a reload', () => {
    renderApp()
    newNote('Gone')
    noteAction('Delete')
    unmount()
    renderApp()
    expect(announced()).toBe('')
    expect(strip()).toBe('')
    expect(savedNotes()).toEqual([])
  })
})

describe('saving', () => {
  it('says so when the device refuses to save', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    renderApp()
    newNote('x')
    expect($('[role="alert"]').textContent).toContain('Couldn’t save on this device')
  })
})

describe('rich text', () => {
  // jsdom has no execCommand; this stand-in inserts HTML the way a browser does.
  function stubEditing() {
    const execCommand = vi.fn((command: string, _ui?: boolean, value?: string) => {
      if (command === 'insertHTML') $('.editor__body').insertAdjacentHTML('beforeend', value ?? '')
      return true
    })
    Object.assign(document, { execCommand })
    return execCommand
  }

  function dispatchWithData(kind: 'paste' | 'drop', html: string) {
    const event = new Event(kind, { bubbles: true, cancelable: true })
    const data = { getData: (type: string) => (type === 'text/html' ? html : '') }
    Object.defineProperty(event, kind === 'paste' ? 'clipboardData' : 'dataTransfer', { value: data })
    act(() => $('.editor__body').dispatchEvent(event))
    return event
  }

  afterEach(() => delete (document as Partial<Document>).execCommand)

  it('strips scripts and event handlers from pasted HTML', () => {
    const execCommand = stubEditing()
    renderApp()
    newNote('x')
    const event = dispatchWithData('paste', '<p onclick="alert(1)">safe</p><script>alert(1)</script><img src=x onerror=alert(1)>')
    expect(event.defaultPrevented).toBe(true)
    expect(execCommand).toHaveBeenCalledWith('insertHTML', false, '<p>safe</p>')
    expect($('.editor__body').innerHTML).toBe('<p>safe</p>')
    expect(savedNotes()[0].body).toBe('<p>safe</p>')
  })

  it('strips dropped HTML from outside the editor', () => {
    const execCommand = stubEditing()
    renderApp()
    newNote('x')
    dispatchWithData('drop', '<p style="color:red">dropped</p><iframe src="https://example.com"></iframe>')
    expect(execCommand).toHaveBeenCalledWith('insertHTML', false, '<p>dropped</p>')
    expect(savedNotes()[0].body).toBe('<p>dropped</p>')
  })

  it('formats from the toolbar and saves the result', () => {
    const execCommand = stubEditing()
    renderApp()
    newNote('x')
    expect($('[role="toolbar"]').getAttribute('aria-label')).toBe('Formatting')
    click(buttonNamed('Bold'))
    expect(execCommand).toHaveBeenCalledWith('bold', false, undefined)
    expect(document.activeElement).toBe($('.editor__body'))
  })
})

describe('finding notes', () => {
  function seed() {
    newNote('Roadmap')
    writeBody('<p>Phase one</p>')
    newNote('Recipes')
    writeBody('<p>Sourdough starter</p>')
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, 'home')
    blur(tags)
  }

  const search = (query: string) => type($<HTMLInputElement>('#sheet-search'), query)

  it('searches titles, body text and tags', () => {
    renderApp()
    seed()
    openFind()
    search('SOURDOUGH')
    expect(rowTitles()).toEqual(['Recipes'])
    search('road')
    expect(rowTitles()).toEqual(['Roadmap'])
    search('home')
    expect(rowTitles()).toEqual(['Recipes'])
  })

  it('shows when nothing matches and clears the search', () => {
    renderApp()
    seed()
    openFind()
    search('lisbon')
    expect($('.empty__title').textContent).toBe('Nothing matches.')
    click(buttonNamed('Clear search'))
    expect($<HTMLInputElement>('#sheet-search').value).toBe('')
    expect(rowTitles()).toEqual(['Recipes', 'Roadmap'])
  })

  it('filters by a tag and back to all notes', () => {
    renderApp()
    seed()
    openFind()
    click(buttonNamed(/^#home,/))
    expect(buttonNamed(/^#home,/).getAttribute('aria-pressed')).toBe('true')
    expect(rowTitles()).toEqual(['Recipes'])
    click(buttonNamed(/^#home,/))
    expect(rowTitles()).toEqual(['Recipes', 'Roadmap'])
  })

  it('clears the filters for a new note so it shows in the list', () => {
    renderApp()
    seed()
    openFind()
    click(buttonNamed(/^#home,/))
    search('sour')
    newNote()
    expect(rowTitles()).toEqual(['Untitled', 'Recipes', 'Roadmap'])
    expect($<HTMLInputElement>('#sheet-search').value).toBe('')
  })

  it('drops the tag filter once no note has the tag', () => {
    renderApp()
    seed()
    openFind()
    click(buttonNamed(/^#home,/))
    const tags = $<HTMLInputElement>('.tags-field__input')
    type(tags, '')
    blur(tags)
    expect(rowTitles()).toEqual(['Recipes', 'Roadmap'])
    expect(document.getElementById('tags-title')).toBeNull()
  })
})

describe('pinning notes', () => {
  it('lists pinned notes first, under Pinned, and keeps the pin after a reload', () => {
    renderApp()
    newNote('Old')
    newNote('New')
    click(buttonNamed(/^Old/))
    click(buttonNamed('Pin'))
    expect(buttonNamed('Pin').getAttribute('aria-pressed')).toBe('true')
    expect(rowTitles()).toEqual(['Old', 'New'])
    expect([...document.querySelectorAll('.group-head__title')].map((label) => label.textContent)).toEqual(['Pinned', 'Today'])

    unmount()
    renderApp()
    expect(rowTitles()).toEqual(['Old', 'New'])
    // Unpinning is an edit, so the note now leads as the latest edited.
    click(buttonNamed('Pin'))
    expect(rowTitles()).toEqual(['Old', 'New'])
    expect([...document.querySelectorAll('.group-head__title')].map((label) => label.textContent)).toEqual(['Today'])
  })
})

describe('editing while the list changes', () => {
  it('keeps the open note when an edit moves it out of the filtered list', () => {
    renderApp()
    newNote('Alpha')
    newNote('Beta')
    unmount()
    renderApp()
    openFind()
    type($<HTMLInputElement>('#sheet-search'), 'beta')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Beta')
    type($<HTMLTextAreaElement>('#note-title'), 'Gamma')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Gamma')
    expect(savedNotes().map((note: { title: string }) => note.title)).toEqual(['Gamma', 'Alpha'])
  })

  it('saves both the tags and the body when the toolbar is used straight from the tags field', () => {
    Object.assign(document, { execCommand: vi.fn(() => true) })
    renderApp()
    newNote('x')
    const tags = $<HTMLInputElement>('.tags-field__input')
    act(() => tags.focus())
    type(tags, 'work')
    click(buttonNamed('Bold'))
    expect(savedNotes()[0].tags).toEqual(['work'])
    delete (document as Partial<Document>).execCommand
  })
})

import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { NOTES_KEY } from '../data/storage'
import { $, addTags, blur, buttonNamed, click, newNote, noteTags, press, renderApp, savedNotes, setupApp, tagField, type } from './testing'

setupApp()

const stored = () => localStorage.getItem(NOTES_KEY)
const announced = () => $('.note-tags [role="status"]').textContent

describe('tags on the note page', () => {
  it('saves what is typed only on Enter or on leaving the field, never per key', () => {
    renderApp()
    newNote('x')
    const field = tagField()
    const before = stored()
    type(field, 'Ide')
    type(field, 'Ideas')
    expect(stored()).toBe(before)
    act(() => field.blur())
    expect(savedNotes()[0].tags).toEqual(['ideas'])
  })

  it('adds one at a time, lowercase and without repeats, keeping spaces inside a tag', () => {
    renderApp()
    newNote('x')
    addTags('#Road Trip')
    // The field stays for the next one.
    expect(document.activeElement).toBe($('.tags-field__input'))
    expect((document.activeElement as HTMLInputElement).value).toBe('')
    addTags('Lisbon, road trip')
    expect(noteTags()).toEqual(['road trip', 'lisbon'])
    expect(savedNotes()[0].tags).toEqual(['road trip', 'lisbon'])
    expect(announced()).toBe('Added #lisbon.')
  })

  it('does not write when the tag is already there or the field is empty', () => {
    renderApp()
    newNote('x')
    addTags('home')
    const before = stored()
    addTags('HOME')
    addTags('  ')
    expect(stored()).toBe(before)
  })

  it('closes on Enter in an empty field and on Escape, saving nothing', () => {
    renderApp()
    newNote('x')
    press(tagField(), 'Enter')
    expect(document.activeElement).toBe($('.note-tags__add'))
    const field = tagField()
    type(field, 'dropped')
    press(field, 'Escape')
    expect(document.querySelector('.tags-field__input')).toBeNull()
    expect(document.activeElement).toBe($('.note-tags__add'))
    expect(savedNotes()[0].tags).toEqual([])
  })

  it('keeps the draft in the field while the window is in the background', () => {
    renderApp()
    newNote('x')
    const field = tagField()
    type(field, 'ide')
    // A window blur fires on the field, which stays the focused element.
    blur(field)
    expect($('.tags-field__input')).toBe(field)
    expect(savedNotes()[0].tags).toEqual([])
  })

  it('removes one at a time and moves focus to the next, then to Add a tag', () => {
    renderApp()
    newNote('x')
    addTags('one, two, three')
    click(buttonNamed('Remove tag two'))
    expect(savedNotes()[0].tags).toEqual(['one', 'three'])
    expect(document.activeElement).toBe(buttonNamed('Remove tag three'))
    expect(announced()).toBe('Removed #two.')
    click(buttonNamed('Remove tag three'))
    expect(document.activeElement).toBe($('.note-tags__add'))
    expect(noteTags()).toEqual(['one'])
  })
})

describe('pin and the page head', () => {
  it('announces Pin as pressed and keeps its name and tooltip', () => {
    renderApp()
    newNote('x')
    const pin = () => buttonNamed('Pin')
    expect([pin().title, pin().getAttribute('aria-pressed')]).toEqual(['Pin', 'false'])
    click(pin())
    expect(pin().getAttribute('aria-pressed')).toBe('true')
    expect(savedNotes()[0].pinned).toBe(true)
  })

  it('writes the day last edited above the title and names the folder', () => {
    localStorage.setItem(NOTES_KEY, JSON.stringify([
      { id: 'a', format: 'rich', title: 'Old', body: '', folder: 'Travel', tags: [], pinned: false, createdAt: '2020-12-01T12:00:00.000Z', updatedAt: '2020-12-13T12:00:00.000Z' },
    ]))
    renderApp()
    const date = $('.editor__date time')
    expect(date.getAttribute('dateTime')).toBe('2020-12-13T12:00:00.000Z')
    expect(date.textContent).toMatch(/Sunday.*13 December.*2020/)
    expect($('.editor__date').title).toMatch(/^Updated /)
    expect($<HTMLSelectElement>('.editor__meta select').title).toBe('Folder: Travel')
  })
})

import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { FOLIO_KEY } from '../data/sources'
import { NOTES_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, rowTitles, setupApp, type, openFind, tagField, rowNamed } from './testing'

setupApp()
HTMLDialogElement.prototype.close = function () { this.open = false }
HTMLDialogElement.prototype.showModal = function () { this.open = true }

describe('note search', () => {
  it.each(['secret note', 'BODY SENTINEL', 'research'])('matches %s and opens a note hidden by library filters', (query) => {
    const stamp = '2022-07-01T09:00:00.000Z'
    localStorage.setItem(FOLIO_KEY, JSON.stringify([
      { id: 'one', title: 'Secret note', body: '<p>Body sentinel</p>', tags: ['research'], pinned: false, createdAt: stamp, updatedAt: stamp },
      { id: 'two', title: 'Other note', body: '', tags: ['work'], pinned: false, createdAt: stamp, updatedAt: stamp },
    ]))
    localStorage.setItem('essentia-dictum-documents', JSON.stringify([{ title: 'Other app sentinel' }]))
    renderApp()
    openFind()
    click(buttonNamed(/^#work,/))
    type($<HTMLInputElement>('#sheet-search'), 'Other')
    expect(rowTitles()).toEqual(['Other note'])
    click(buttonNamed('Done'))
    click($('.ui-search-trigger'))
    type($<HTMLInputElement>('dialog input'), 'Other app sentinel')
    expect(document.querySelector('dialog button[role="option"]')).toBeNull()
    type($<HTMLInputElement>('dialog input'), query)
    click($('dialog button[role="option"]'))
    expect($('.title-note').textContent).toBe('All notes')
    expect(rowTitles()).toContain('Secret note')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Secret note')
    expect(document.activeElement).toBe($('#note-title'))
  })
})

it('preserves an uncommitted tag draft while search takes focus', () => {
  const stamp = '2022-07-01T09:00:00.000Z'
  localStorage.setItem(FOLIO_KEY, JSON.stringify([{ id: 'one', title: 'Note', body: '', tags: ['saved'], pinned: false, createdAt: stamp, updatedAt: stamp }]))
  renderApp()
  const field = tagField()
  type(field, 'draft tag')
  field.focus()
  const before = localStorage.getItem(NOTES_KEY)
  act(() => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })))
  expect(localStorage.getItem(NOTES_KEY)).toBe(before)
  click(buttonNamed('Close'))
  expect(field.value).toBe('draft tag')
  expect(document.activeElement).toBe(field)
  act(() => $('.ui-search-trigger').focus())
  click($('.ui-search-trigger'))
  expect(localStorage.getItem(NOTES_KEY)).toBe(before)
})

it('saves a tag still being typed when the search opens another note', () => {
  const stamp = '2022-07-01T09:00:00.000Z'
  const note = (title: string) => ({ id: title, title, body: '', tags: [], pinned: false, createdAt: stamp, updatedAt: stamp })
  localStorage.setItem(FOLIO_KEY, JSON.stringify([note('Draft'), note('Other')]))
  renderApp()
  click(rowNamed('Draft'))
  const field = tagField()
  type(field, 'ide')
  act(() => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })))
  type($<HTMLInputElement>('dialog input'), 'Other')
  click($('dialog button[role="option"]'))
  expect($<HTMLTextAreaElement>('#note-title').value).toBe('Other')
  const saved: { title: string; tags: string[] }[] = JSON.parse(localStorage.getItem(NOTES_KEY)!)
  expect(Object.fromEntries(saved.map((item) => [item.title, item.tags]))).toEqual({ Draft: ['ide'], Other: [] })
})

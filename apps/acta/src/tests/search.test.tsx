import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, categoryNamed, click, listNamed, renderApp, searchField, setupApp, taskTexts, type } from './testing'

setupApp()
HTMLDialogElement.prototype.close = function () { this.open = false }
HTMLDialogElement.prototype.showModal = function () { this.open = true }

function openSearch(query: string) {
  click($('.ui-search-trigger'))
  type($<HTMLInputElement>('dialog.ui-search input'), query)
}

describe('task search', () => {
  it.each(['hidden task', 'ARCHIVE'])('finds %s outside every filter and opens its editor', (query) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { id: 'hidden', text: 'Hidden task', category: 'Archive', completed: true, due: '' },
      { id: 'shown', text: 'Visible task', category: 'Work', completed: false, due: '' },
    ]))
    renderApp()
    click(listNamed('Someday'))
    click(categoryNamed('Work'))
    type(searchField(), 'visible')
    expect(taskTexts()).toEqual(['Visible task'])
    openSearch(query)
    click($('dialog button[role="option"]'))
    expect(document.querySelector('dialog [role="option"]')).toBeNull()
    expect(searchField().value).toBe('')
    expect(listNamed('Done').getAttribute('aria-current')).toBe('true')
    expect(categoryNamed('Work').getAttribute('aria-pressed')).toBe('false')
    expect($<HTMLInputElement>('#edit-hidden-text').value).toBe('Hidden task')
    expect(document.activeElement).toBe($<HTMLInputElement>('#edit-hidden-text'))
  })

  it('leaves an open editor and its draft alone on Ctrl+K', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'one', text: 'Saved text', category: 'Work', completed: false, due: '' }]))
    renderApp()
    click(listNamed('Someday'))
    click(buttonNamed('Edit “Saved text”'))
    const draft = $<HTMLInputElement>('#edit-one-text')
    type(draft, 'Unsaved draft')
    draft.focus()
    const before = localStorage.getItem(STORAGE_KEY)
    act(() => draft.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })))
    expect(document.querySelector('dialog.ui-search')).toBeNull()
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
    expect(draft.value).toBe('Unsaved draft')
    expect(document.activeElement).toBe(draft)
  })
})

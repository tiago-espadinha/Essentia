import { setLocale } from '@essentia/ui'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createNote, type Note } from '../domain/notes'
import { $, noteAction, renderApp, rowNamed, rowTitles, setupApp } from './testing'

// Times are built from local parts, so the tests hold in any time zone.
const at = (month: number, day: number, hour = 12, minute = 0) => new Date(2026, month - 1, day, hour, minute)
const note = (title: string, edited: Date, changes: Partial<Note> = {}): Note => ({ ...createNote(edited, title), title, ...changes })
const seed = (...notes: Note[]) => localStorage.setItem('essentia-notes', JSON.stringify(notes))
const groups = () =>
  [...document.querySelectorAll('.group-head')].map((head) => [
    head.querySelector('h3')!.textContent,
    head.querySelector('.group-head__count')!.textContent,
    [...head.nextElementSibling!.querySelectorAll('.note-row__title')].map((title) => title.textContent),
  ])
const meta = (title: string) => [
  rowNamed(title).querySelector('.note-row__folder')!.textContent,
  rowNamed(title).querySelector('.note-row__stamp')!.textContent,
]
const tone = (title: string) => rowNamed(title).querySelector('.category-marker')!.getAttribute('data-category-tone')

describe('the grouped list', () => {
  setupApp()
  // Thursday 10 December 2026.
  beforeEach(() => {
    vi.useFakeTimers({ now: at(12, 10, 15) })
  })
  afterEach(() => setLocale('en-GB'))

  const fill = () =>
    seed(
      note('Books', at(12, 8), { pinned: true, folder: 'Reading' }),
      note('Lisbon', at(12, 10, 12, 40), { folder: 'Travel', body: '<p>one hill a day</p>' }),
      note('Soup', at(12, 9), { body: '<p>leeks</p>' }),
      note('Porto', at(11, 29), { folder: 'Travel' }),
    )

  it('groups the notes by their last edit, with counts and no empty group', () => {
    fill()
    renderApp()
    expect(groups()).toEqual([
      ['Pinned', '1', ['Books']],
      ['Today', '1', ['Lisbon']],
      ['Earlier this week', '1', ['Soup']],
      ['Before that', '1', ['Porto']],
    ])
  })

  it('writes the folder, the time today or the date, and the word count', () => {
    fill()
    renderApp()
    expect(meta('Lisbon')).toEqual(['Travel', '12:40'])
    expect(meta('Porto')).toEqual(['Travel', '29 Nov'])
    expect(meta('Soup')).toEqual(['Unfiled', expect.stringMatching(/^Wed,? 9 Dec$/)])
    expect(rowNamed('Lisbon').querySelector('.note-row__words')!.textContent).toBe('4')
    expect(rowNamed('Lisbon').textContent).toContain('4 words')
    expect(rowNamed('Soup').textContent).toContain('1 word')
  })

  it('gives a folder one colour in every row, and Unfiled the neutral ring', () => {
    fill()
    renderApp()
    expect(tone('Lisbon')).toBe(tone('Porto'))
    expect(tone('Lisbon')).not.toBe(tone('Books'))
    expect(tone('Soup')).toBe('0')
  })

  it('writes the groups and rows in Portuguese', () => {
    setLocale('pt-PT')
    fill()
    renderApp()
    expect(groups().map(([label]) => label)).toEqual(['Fixadas', 'Hoje', 'Esta semana', 'Antes disso'])
    expect(meta('Soup')[0]).toBe('Sem pasta')
    expect(rowNamed('Lisbon').textContent).toContain('4 palavras')
  })

  it('regroups at midnight', () => {
    fill()
    renderApp()
    act(() => vi.advanceTimersByTime(at(12, 11, 0).getTime() - Date.now()))
    expect(groups()[1]).toEqual(['Earlier this week', '2', ['Lisbon', 'Soup']])
    expect(meta('Lisbon')[1]).toMatch(/^Thu,? 10 Dec$/)
  })

  it('regroups on coming back after the device slept past midnight', () => {
    fill()
    renderApp()
    vi.setSystemTime(at(12, 14, 9))
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(groups().map(([label]) => label)).toEqual(['Pinned', 'Before that'])
  })

  it('opens on the note edited last, not on an older pinned one', () => {
    fill()
    renderApp()
    expect(rowTitles()[0]).toBe('Books')
    expect(rowNamed('Lisbon').getAttribute('aria-current')).toBe('true')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Lisbon')
  })

  it('keeps the note being read when a newer one arrives from another tab', () => {
    fill()
    renderApp()
    act(() => $<HTMLTextAreaElement>('#note-title').focus())
    const stored = JSON.parse(localStorage.getItem('essentia-notes')!)
    seed(note('Arrived', at(12, 10, 14)), ...stored)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'essentia-notes' }))
    })
    expect(rowTitles()).toContain('Arrived')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Lisbon')
  })

  it('opens the next note in the order shown after a delete, with focus on its row', () => {
    fill()
    renderApp()
    act(() => rowNamed('Lisbon').click())
    noteAction('Delete')
    expect(rowTitles()).toEqual(['Books', 'Soup', 'Porto'])
    expect(rowNamed('Soup').getAttribute('aria-current')).toBe('true')
    expect(document.activeElement).toBe(rowNamed('Soup'))
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('Soup')
  })
})

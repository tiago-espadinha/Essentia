import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { setLocale } from '@essentia/ui'
import { addDays, type Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, click, renderApp, setupApp, TODAY, type, unmount } from './testing'

setupApp()
afterEach(() => setLocale('en-GB'))

function store(habit: Partial<Habit>) {
  const base = { id: 'h0', name: 'Read', category: 'General', createdAt: '2022-08-12T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...base, ...habit }]))
}

const stored = (): Habit => JSON.parse(localStorage.getItem(STORAGE_KEY)!)[0]

/** `count` consecutive days ending today, each with `value(i)`; i = 0 is today. */
const days = (count: number, value: (i: number) => number = () => 1) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [addDays(TODAY, -i), value(i)]))

const openHistory = () => click($('.habit__name'))
const shownDays = () => [...document.querySelectorAll('.history__entry time')].map((time) => time.getAttribute('datetime'))
const months = () => [...document.querySelectorAll('.history__month-title')].map((title) => title.textContent)
/** A row's date and state, its cell left out. */
const text = (entry: Element) => `${entry.querySelector('time')!.textContent} ${entry.querySelector('.history__state')!.textContent}`.trim()
const rows = () => [...document.querySelectorAll('.history__entry')].map(text)
const row = (day: string) => $(`#history-day-${day}`)
const leave = (input: HTMLElement) => act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))

describe('habit history', () => {
  it('lists the due days with nothing logged as missed, and today as not yet', () => {
    store({})
    renderApp()
    openHistory()
    expect($('#history-title').textContent).toBe('History')
    expect($('.history .detail__head').textContent).toContain('No check-ins yet.')
    expect(rows()).toEqual(['Mon 15 Aug not yet', 'Sun 14 Aug missed', 'Sat 13 Aug missed', 'Fri 12 Aug missed'])
    expect(document.querySelector('.history__more')).toBeNull()
  })

  it('lists every day beyond 30 days, newest first, revealing older batches until the oldest', () => {
    // 130 days: 60 + 60 + 10, from 8 April 2022 to today.
    store({ log: days(130) })
    renderApp()
    openHistory()

    expect($('.history .detail__head').textContent).toContain('130 days logged')
    expect(shownDays()).toHaveLength(60)
    expect(shownDays()[0]).toBe(TODAY)
    expect(months()).toEqual(['August 2022 15 days', 'July 2022 31 days', 'June 2022 30 days'])

    click($('.history__more'))
    expect(shownDays()).toHaveLength(120)
    expect(document.activeElement).toBe(row(addDays(TODAY, -60)))

    expect($('.history__more').textContent).toContain('10 more')
    click($('.history__more'))
    expect(shownDays()).toHaveLength(130)
    expect(new Set(shownDays()).size).toBe(130)
    expect(shownDays().at(-1)).toBe('2022-04-08')
    expect(months().at(-1)).toBe('April 2022 23 days')
    expect(document.querySelector('.history__more')).toBeNull()
  })

  it('shortens an amount of 1,000 and above in its cell, and shows it in full while it is edited', () => {
    store({ unit: 'pages', target: 10, log: { [TODAY]: 15000, '2022-08-14': 1500, '2022-08-12': 999 } })
    renderApp()
    openHistory()
    const inputs = () => [...document.querySelectorAll<HTMLInputElement>('.history .week-cell__input')]

    expect(inputs().map((input) => input.value)).toEqual(['15k', '1.5k', '', '999'])
    expect(inputs()[0].getAttribute('aria-label')).toBe('Read, Monday 15 August (pages), 15000')
    act(() => inputs()[0].focus())
    expect(inputs()[0].value).toBe('15000')
    leave(inputs()[0])
    expect(inputs()[0].value).toBe('15k')
  })

  it('shows the stored day, the amount in Week’s cell and whether the target was met, in words', () => {
    store({ unit: 'pages', target: 10, log: { [TODAY]: 12, '2022-08-14': 9.5, '2022-08-12': 10 } })
    renderApp()
    openHistory()

    expect(rows()).toEqual(['Mon 15 Aug target met', 'Sun 14 Aug below target', 'Sat 13 Aug missed', 'Fri 12 Aug target met'])
    expect([...document.querySelectorAll<HTMLInputElement>('.history .week-cell__input')].map((input) => input.value)).toEqual(['12', '9.5', '', '10'])
    expect(row('2022-08-14').querySelector('input')!.getAttribute('aria-label')).toBe('Read, Sunday 14 August (pages)')
  })

  it('lists a bonus day off and leaves out the empty ones', () => {
    // Mondays only; 13 August is a Saturday.
    store({ days: [1], log: { '2022-08-13': 1 } })
    renderApp()
    openHistory()
    expect(rows()).toEqual(['Mon 15 Aug not yet', 'Sat 13 Aug Checked in'])
  })

  it('edits a day as Week does: a yes/no cell toggles, an amount is typed in place', () => {
    store({})
    renderApp()
    openHistory()
    const check = row('2022-08-13').querySelector('button')!
    expect(check.getAttribute('aria-label')).toBe('Read, Saturday 13 August')
    click(check)
    expect(stored().log).toEqual({ '2022-08-13': 1 })
    expect(text(row('2022-08-13'))).toBe('Sat 13 Aug Checked in')
    expect(row('2022-08-13').querySelector('button')!.getAttribute('aria-pressed')).toBe('true')
    unmount()

    store({ unit: 'pages', target: 10 })
    renderApp()
    openHistory()
    const input = row('2022-08-14').querySelector('input')!
    type(input, '11')
    leave(input)
    expect(stored().log).toEqual({ '2022-08-14': 11 })
    expect(text(row('2022-08-14'))).toBe('Sun 14 Aug target met')

    type(input, 'lots')
    leave(input)
    expect($('#history-error').textContent).toContain('The saved amount was kept.')
    expect(input.getAttribute('aria-describedby')).toBe('history-error')
    expect(stored().log).toEqual({ '2022-08-14': 11 })
  })

  it('keeps a cleared bonus day listed while the page is open', () => {
    store({ days: [1], log: { '2022-08-13': 1 } })
    renderApp()
    openHistory()
    const check = row('2022-08-13').querySelector('button')!
    click(check)
    expect(stored().log).toEqual({})
    expect(rows()).toEqual(['Mon 15 Aug not yet', 'Sat 13 Aug'])
    expect(row('2022-08-13').querySelector('button')).toBe(check)
  })

  it('reads in Portuguese', () => {
    act(() => setLocale('pt-PT'))
    store({ unit: 'páginas', target: 10, log: { [TODAY]: 12, '2022-08-14': 2 } })
    renderApp()
    click($('#habit-h0-stats'))
    expect($('#history-title').textContent).toBe('Histórico')
    expect($('.history .detail__head').textContent).toContain('2 dias registados')
    expect([...document.querySelectorAll('.history__state')].map((state) => state.textContent)).toEqual(['objetivo atingido', 'abaixo do objetivo', 'em falta', 'em falta'])
  })
})

describe('history notes', () => {
  const note = (day: string) => $<HTMLInputElement>(`#history-note-${day}`)
  const yesterday = addDays(TODAY, -1)
  const enter = (input: HTMLInputElement) => act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))

  it('saves a note when the field is left, edits it, and clears it when emptied', () => {
    store({ askNote: true, log: days(2) })
    renderApp()
    openHistory()
    expect(note(yesterday).placeholder).toBe('Add a note')
    expect(note(yesterday).getAttribute('aria-label')).toBe('Note for Sun 14 Aug')
    type(note(yesterday), 'Finished chapter ')
    expect(note(yesterday).value).toBe('Finished chapter ')
    leave(note(yesterday))
    expect(stored().notes).toEqual({ [yesterday]: 'Finished chapter' })
    type(note(yesterday), 'Chapter 10')
    enter(note(yesterday))
    expect(stored().notes).toEqual({ [yesterday]: 'Chapter 10' })
    type(note(yesterday), '')
    leave(note(yesterday))
    expect(stored()).not.toHaveProperty('notes')
  })

  it('refuses a note over 280 characters with its own message, keeping the stored one', () => {
    store({ askNote: true, notes: { [TODAY]: 'Kept' } })
    renderApp()
    openHistory()
    type(note(TODAY), 'a'.repeat(281))
    leave(note(TODAY))
    expect(note(TODAY).getAttribute('aria-invalid')).toBe('true')
    expect($(`#history-note-${TODAY}-error`).textContent).toBe('Keep the note to 280 characters.')
    expect(stored().notes).toEqual({ [TODAY]: 'Kept' })
  })

  it('takes a note on a missed day, and keeps it when the check-in is cleared', () => {
    store({ askNote: true, log: { [TODAY]: 1 } })
    renderApp()
    openHistory()
    type(note(yesterday), 'Sick')
    leave(note(yesterday))
    type(note(TODAY), 'Short walk')
    leave(note(TODAY))
    click(row(TODAY).querySelector<HTMLElement>('button[aria-pressed]')!)
    expect(stored().log).toEqual({})
    expect(stored().notes).toEqual({ [yesterday]: 'Sick', [TODAY]: 'Short walk' })
  })

  it('shows no note field on a habit without Ask for a note, and keeps its stored notes', () => {
    store({ days: [1, 3], log: days(2), notes: { [yesterday]: 'Kept', '2022-08-13': 'Old' } })
    renderApp()
    openHistory()
    expect(document.querySelector('.history__note')).toBeNull()
    expect(shownDays()).not.toContain('2022-08-13')
    expect(stored().notes).toEqual({ [yesterday]: 'Kept', '2022-08-13': 'Old' })
  })
})

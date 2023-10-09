import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, openStats, renderApp, setupApp, submit, type } from './testing'

setupApp()

// TODAY is Monday 15 August 2022; the habits started on 1 August unless they say otherwise.
function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const figures = () => [...document.querySelectorAll('.ui-stat-strip__figure')].map((figure) => figure.textContent)
const currentTab = () => document.querySelector('.ui-view-tab[aria-current]')!.textContent
const trendRows = () => [...$('#trend-title').closest('section')!.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))

describe('habit page', () => {
  it('opens from Year in place of the tab and goes back to it on the habit’s name', () => {
    store([{ name: 'Stretch' }])
    renderApp()
    click(buttonNamed('Year'))
    click($('#habit-h0-stats'))

    expect($('.year').closest('[hidden]')).not.toBeNull()
    expect($('h1').textContent).toBe('Stretch')
    expect(document.activeElement).toBe($('#habit-detail-title'))
    expect(currentTab()).toBe('Year')
    expect($('.detail__back').textContent).toBe('Year')
    expect($('.detail__back').getAttribute('aria-label')).toBe('Back to Year')
    expect(document.querySelector('.detail__crumbs, .detail nav')).toBeNull()

    click($('.detail__back'))
    expect(document.querySelector('.detail')).toBeNull()
    expect($('h1').textContent).toBe('2022')
    expect(document.activeElement).toBe($('#habit-h0-stats'))
  })

  it('goes back to the year it was opened from', () => {
    store([{ name: 'Stretch', createdAt: '2021-03-01T08:00:00.000Z' }])
    renderApp()
    click(buttonNamed('Year'))
    click(buttonNamed('Earlier'))
    click($('#habit-h0-stats'))
    click($('.detail__back'))
    expect($('h1').textContent).toBe('2021')
    expect(document.activeElement).toBe($('#habit-h0-stats'))
  })

  it('closes when another tab is chosen', () => {
    store([{ name: 'Stretch' }])
    renderApp()
    openStats('Stretch')
    click(buttonNamed('Week'))
    expect(document.querySelector('.detail')).toBeNull()
    expect(currentTab()).toBe('Week')
  })

  it('rounds this week’s average a day to one decimal', () => {
    store([{ name: 'Meditate', unit: 'min', target: 15, log: { '2022-08-15': 16.666 } }])
    renderApp()
    openStats('Meditate')

    expect(figures().at(-1)).toBe('This week16.7min a day')
  })

  it('shows an amount’s goal, its weekly average a day and its heatmap shaded by amount', () => {
    store([{ name: 'Read', unit: 'pages', target: 10, log: { '2022-08-08': 20, '2022-08-09': 4, '2022-08-15': 6 } }])
    renderApp()
    openStats('Read')

    expect($('.detail__meta').textContent).toBe('General · Every day · 10 pages a day')
    expect(figures().at(-1)).toBe('This week6pages a day')
    expect($('#trend-title').textContent).toBe('Average pages a day, by week')
    expect($('#trend-title + .label').textContent).toBe('Dashed line: goal of 10')
    // Week of 8 August: 24 pages over 7 days; the open today counts once something is logged.
    expect(trendRows().slice(-3)).toEqual([['1 Aug', '0 pages'], ['8 Aug', '3.43 pages'], ['15 Aug', '6 pages']])
    expect(trendRows()[0]).toEqual(['2 May', 'Nothing logged'])

    expect(document.querySelectorAll('.detail .year-grid .year-cell')).toHaveLength(26 * 7)
    expect(document.querySelectorAll('.detail .year-grid .year-cell--4')).toHaveLength(1)
    expect(document.querySelectorAll('.detail .year-grid .year-cell--1')).toHaveLength(1)
    expect(document.querySelectorAll('.detail__heat .year-cell--today')).toHaveLength(1)
    expect($('.detail .year-legend').textContent).toBe('LessMore')
    expect($('#heat-title ~ .visually-hidden caption').textContent).toBe('Read by month, last 26 weeks')
  })

  it('shows a yes/no habit’s weekly share of due days done, with a two-shade less-to-more legend', () => {
    store([{ name: 'Stretch', log: { '2022-08-13': 1, '2022-08-14': 1 } }])
    renderApp()
    openStats('Stretch')

    expect(figures()).toEqual(['Current streak2days', 'Best streak2days', 'Strength19out of 100', 'This week–Nothing due yet'])
    expect($('#trend-title').textContent).toBe('Due days done, by week')
    expect(trendRows().slice(-2)).toEqual([['8 Aug', '29%'], ['15 Aug', 'Nothing due']])
    expect(document.querySelector('#trend-title + .label')).toBeNull()
    expect($('.detail .year-legend').textContent).toBe('LessMore')
    expect(document.querySelectorAll('.detail .year-legend .year-cell')).toHaveLength(2)
  })

  it('edits the habit from its page and returns focus to Edit habit', () => {
    store([{ name: 'Stretch' }])
    renderApp()
    openStats('Stretch')
    click(buttonNamed('Edit habit'))
    type($<HTMLInputElement>('#edit-name'), 'Stretch more')
    submit($<HTMLFormElement>('dialog form'))

    expect($('h1').textContent).toBe('Stretch more')
    expect(document.activeElement).toBe($('#habit-detail-edit'))
  })

  describe('on a phone', () => {
    const phone = () => vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    const rows = () => document.querySelectorAll('.history__entry').length
    const key = (element: Element, name: string) => act(() => { element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) })
    const menuItems = () => [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent)

    it('keeps Edit and Delete in a ⋯ menu that the keyboard operates', () => {
      phone()
      store([{ name: 'Stretch' }])
      renderApp()
      openStats('Stretch')
      expect(document.querySelectorAll('.detail__actions button')).toHaveLength(1)

      const more = $('#habit-detail-edit')
      expect(more.getAttribute('aria-haspopup')).toBe('menu')
      key(more, 'ArrowDown')
      expect(menuItems()).toEqual(['Edit habit', 'Delete'])
      expect(document.activeElement?.textContent).toBe('Edit habit')
      key(document.activeElement!, 'ArrowDown')
      expect(document.activeElement?.textContent).toBe('Delete')
      key(document.activeElement!, 'Escape')
      expect(document.querySelector('[role="menu"]')).toBeNull()
      expect(document.activeElement).toBe(more)
    })

    it('edits from the menu and returns focus to the ⋯ button', () => {
      phone()
      store([{ name: 'Stretch' }])
      renderApp()
      openStats('Stretch')
      click($('#habit-detail-edit'))
      click(buttonNamed('Edit habit'))
      type($<HTMLInputElement>('#edit-name'), 'Stretch more')
      submit($<HTMLFormElement>('dialog form'))

      expect($('h1').textContent).toBe('Stretch more')
      expect(document.activeElement).toBe($('#habit-detail-edit'))
    })

    it('deletes from the menu, back on Today with Undo', () => {
      phone()
      store([{ name: 'Stretch' }])
      renderApp()
      openStats('Stretch')
      click($('#habit-detail-edit'))
      click(buttonNamed('Delete'))

      expect(document.querySelector('.detail')).toBeNull()
      expect(currentTab()).toBe('Today')
      click(buttonNamed('Undo'))
      expect($('.habit__name').textContent).toBe('Stretch')
    })

    it('lists the last 7 days, with All history adding the heatmap and the whole list', () => {
      phone()
      store([{ name: 'Stretch' }])
      renderApp()
      openStats('Stretch')
      expect(rows()).toBe(7)
      expect(document.querySelector('.detail__heat')).toBeNull()
      expect(buttonNamed('All history').getAttribute('aria-expanded')).toBe('false')

      click(buttonNamed('All history'))
      expect(rows()).toBe(15)
      expect($('.detail__heat')).not.toBeNull()
      expect(buttonNamed('Last 7 days').getAttribute('aria-expanded')).toBe('true')

      click(buttonNamed('Last 7 days'))
      expect(rows()).toBe(7)
      expect(document.querySelector('.detail__heat')).toBeNull()
    })
  })
})

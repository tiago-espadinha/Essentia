import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, setupApp } from './testing'

setupApp()

// TODAY is Monday 15 August 2022; the habits started on 1 August unless they say otherwise.
function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const openYear = () => click(buttonNamed('Year'))
const allCells = () => [...document.querySelectorAll('.year:first-of-type .year-grid .year-cell')]
const tableRows = (table: Element) => [...table.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
const habitRows = () => [...document.querySelectorAll('.year-habit')]

describe('year view', () => {
  it('sits between Month and Stats and opens on this year', () => {
    store([{ name: 'Stretch' }])
    renderApp()
    expect([...document.querySelectorAll('.ui-view-tab')].map((tab) => tab.textContent)).toEqual(['Today', 'Week', 'Month', 'Year', 'Stats'])
    openYear()
    expect($('h1').textContent).toBe('2022')
    expect(allCells()).toHaveLength(365)
    expect(buttonNamed('Later').disabled).toBe(true)
    expect(buttonNamed('Earlier').disabled).toBe(true)
    expect(document.querySelector('.year-months')!.textContent).toBe('JanFebMarAprMayJunJulAugSeptOctNovDec')
    expect([...document.querySelectorAll('.year-legend')].map((legend) => legend.textContent)).toEqual(['LessMore', 'LessMore'])
  })

  it('shades every habit a day and gives each month in a table', () => {
    store([
      { name: 'Stretch', log: { '2022-08-01': 1, '2022-08-02': 1 } },
      { name: 'Read', log: { '2022-08-01': 1 } },
    ])
    renderApp()
    openYear()
    // The cells run from 1 January; 1 August is the 213th day.
    const cell = (august: number) => allCells()[211 + august]
    expect(cell(1).className).toBe('year-cell year-cell--4')
    expect(cell(2).className).toBe('year-cell year-cell--2')
    expect(cell(3).className).toBe('year-cell year-cell--0')
    expect(cell(20).className).toBe('year-cell year-cell--none year-cell--later')
    expect(cell(31).className).toBe('year-cell year-cell--none year-cell--later')
    expect(allCells()[211].className).toBe('year-cell year-cell--none')
    expect(document.querySelector('.year .year-grid')!.getAttribute('aria-hidden')).toBe('true')

    const table = $('.year .visually-hidden table')
    expect(table.querySelector('caption')!.textContent).toBe('Due habits done each month, 2022')
    expect(tableRows(table).slice(6, 9)).toEqual([
      ['July', '0 of 0', '0'],
      ['August', '3 of 28', '1'],
      ['September', '0 of 0', '0'],
    ])
  })

  it('lists each habit with its strip, its year in figures and a name that opens its page', () => {
    store([
      { name: 'Stretch', days: [1], log: { '2022-08-01': 1, '2022-08-08': 1 } },
      { name: 'Read', unit: 'pages', target: 10, log: { '2022-08-01': 12, '2022-08-02': 4 } },
    ])
    renderApp()
    openYear()
    const [stretch, read] = habitRows()
    expect(stretch.querySelector('.week__name')!.textContent).toBe('Stretch, open its page')
    expect(stretch.querySelector('.week__schedule')!.textContent).toBe('Mon')
    expect(stretch.querySelector('.year-habit__count')!.textContent).toBe('2 days done100% of due days')
    expect(read.querySelector('.year-habit__count')!.textContent).toBe('16 pages7% of due days')
    expect(read.querySelectorAll('.year-cell--3')).toHaveLength(1)
    expect(read.querySelectorAll('.year-cell--1')).toHaveLength(1)

    const table = read.querySelector('table')!
    expect(table.querySelector('caption')!.textContent).toBe('Read by month, 2022')
    expect(tableRows(table)[7]).toEqual(['August', '1 of 14', '16 pages'])
    expect(stretch.querySelectorAll('thead th')).toHaveLength(2)

    click(stretch.querySelector<HTMLButtonElement>('.week__name')!)
    expect($('h1').textContent).toBe('Stretch')
  })

  it('goes back a year to the oldest habit’s first, handing focus between the arrows', () => {
    store([{ name: 'Old', createdAt: '2020-06-01T08:00:00.000Z', log: { '2020-06-01': 1 } }])
    renderApp()
    openYear()
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('2021')
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('2020')
    expect(allCells()).toHaveLength(366)
    expect(buttonNamed('Earlier').disabled).toBe(true)
    expect(document.activeElement).toBe(buttonNamed('Later'))
    click(buttonNamed('This year'))
    expect($('h1').textContent).toBe('2022')
    expect(document.activeElement).toBe(buttonNamed('Earlier'))
  })

  it('follows the sidebar filters', () => {
    store([{ name: 'Stretch', category: 'Health' }, { name: 'Read', category: 'Mind' }])
    renderApp()
    openYear()
    expect(habitRows()).toHaveLength(2)
    click([...document.querySelectorAll<HTMLButtonElement>('.category-list__row')].find((row) => row.textContent?.includes('Mind'))!)
    expect(habitRows().map((row) => row.querySelector('.week__name')!.textContent)).toEqual(['Read, open its page'])
  })
})

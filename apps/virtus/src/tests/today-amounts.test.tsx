import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, renderApp, setupApp, TODAY } from './testing'

setupApp()

// TODAY is Monday 15 August 2022; the habits started on 1 August.
function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const figureOf = (name: string) =>
  [...document.querySelectorAll('.habit')].find((row) => row.querySelector('.habit__name')?.textContent === name)?.querySelector('.amount-box__figure')

describe('Today amount boxes', () => {
  it('write the logged amount in the box, shortened from 1,000, and nothing for a day with none', () => {
    store([
      { name: 'Run', unit: 'km', target: 5, log: { [TODAY]: 2.5 } },
      { name: 'Steps', unit: 'steps', target: 10000, log: { [TODAY]: 1500 } },
      { name: 'Water', unit: 'l', target: 2 },
    ])
    renderApp()
    expect(figureOf('Run')?.textContent).toBe('2.5')
    expect(figureOf('Steps')?.textContent).toBe('1.5k')
    expect(figureOf('Water')).toBeNull()
  })

  it('keep the figure out of the accessible name, which already states the amount in full', () => {
    store([{ name: 'Run', unit: 'km', target: 5, log: { [TODAY]: 5 } }])
    renderApp()
    expect(figureOf('Run')?.getAttribute('aria-hidden')).toBe('true')
    expect($('.amount-box button').getAttribute('aria-label')).toBe('Log km for “Run”, 5 / 5 km today, target met')
  })
})

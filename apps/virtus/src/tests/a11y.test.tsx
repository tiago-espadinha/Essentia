import axe from 'axe-core'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, addHabit, buttonNamed, click, openNewHabit, openStats, renderApp, setupApp, submit, type, editHabit, deleteHabit } from './testing'

setupApp()

// jsdom has no layout or computed colours, so contrast is checked in the browser
// by the design critique instead. The whole body, so open dialogs are included.
// The heat grids (Year and a habit's page) are left out: they are aria-hidden drawings of
// hundreds of empty cells, which nearly doubled the axe run and let it near the time limit
// under load. Their text alternative, the month tables, is still checked, and a test below
// keeps the grids hidden and free of controls.
const context = { include: [document.body], exclude: ['.year-grid'] }

// axe refuses to start while an earlier run is unfinished. A test that times out on a busy
// machine leaves its run going, so each run waits for the last one to settle first; otherwise
// that one timeout fails every test after it with "Axe is already running".
let lastRun: Promise<unknown> = Promise.resolve()

async function seriousViolations(): Promise<string[]> {
  const run = lastRun.then(() => axe.run(context, { rules: { 'color-contrast': { enabled: false } } }))
  lastRun = run.catch(() => undefined)
  const { violations } = await run
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
}

function seed() {
  const base = { createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null }
  const habits: Partial<Habit>[] = [
    { name: 'Stretch', category: 'Health', log: { '2022-08-13': 1, '2022-08-14': 1, '2022-08-15': 1 } },
    { name: 'Read', category: 'Learning', unit: 'pages', target: 20, log: { '2022-08-14': 12 } },
    { name: 'Call home', category: 'Social', days: [0], log: {} },
  ]
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, ...habit }))))
}

describe('accessibility', () => {
  it('has no serious violations in the empty state', async () => {
    renderApp()
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations with the New habit name error shown', async () => {
    renderApp()
    openNewHabit()
    submit($<HTMLFormElement>('dialog form'))
    expect(await seriousViolations()).toEqual([])
  })

  it.each(['Today', 'Week', 'Month', 'Year', 'Stats'])('has no serious violations in %s with habits', async (view) => {
    seed()
    renderApp()
    click(buttonNamed(view))
    expect(await seriousViolations()).toEqual([])
  })

  it.each([
    ['Year', () => click(buttonNamed('Year'))],
    ['a habit’s page', () => openStats('Read')],
  ])('keeps the heat grids it leaves out hidden and free of controls in %s', (_screen, open) => {
    seed()
    renderApp()
    open()
    const grids = [...document.querySelectorAll('.year-grid')]
    expect(grids.length).toBeGreaterThan(0)
    for (const grid of grids) {
      expect(grid.getAttribute('aria-hidden')).toBe('true')
      // Only empty spans, so nothing in a grid can take focus.
      expect(grid.querySelector(':not(span), [tabindex]')).toBeNull()
    }
  })

  it('has no serious violations in Stats without habits', async () => {
    renderApp()
    click(buttonNamed('Stats'))
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations when a search matches nothing', async () => {
    seed()
    renderApp()
    type($<HTMLInputElement>('#search'), 'swim')
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations on a habit’s page', async () => {
    seed()
    renderApp()
    openStats('Read')
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations in the shortcuts dialog', async () => {
    renderApp()
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' })) })
    expect($('dialog [role="switch"]')).not.toBeNull()
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations while editing', async () => {
    seed()
    renderApp()
    editHabit('Stretch')
    expect(await seriousViolations()).toEqual([])
  })

  it('has no serious violations with the undo notice shown', async () => {
    renderApp()
    addHabit('Gone')
    deleteHabit('Gone')
    expect(await seriousViolations()).toEqual([])
  })
})

import { afterEach, describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, setupApp, TODAY } from './testing'

setupApp()

afterEach(() => window.getSelection()?.removeAllRanges())

// TODAY is Monday 15 August 2022; the habits started on 1 August.
function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const page = () => document.querySelector('#habit-detail-title')?.textContent ?? null

// Each view, the row of its amount habit (Run), what in it opens the page, and what edits instead.
const VIEWS = [
  {
    view: 'Week', row: '.week__row:nth-child(2)', opens: ['.week__name', '.week__schedule', '.week__habit', '.week__total', '.week__figure'],
    edits: ['.week__row:nth-child(1) .week__cell', '.week__row:nth-child(1) button.week-cell', '.week__row:nth-child(2) input'],
  },
  {
    view: 'Month', row: '.day-editor__row:nth-child(2)', opens: ['.week__name', '.week__schedule', '.category-marker'],
    edits: ['.day-editor__row:nth-child(1) button.week-cell', '.day-editor__row:nth-child(2) .week-cell', '.day-editor__row:nth-child(2) input'],
  },
  { view: 'Year', row: '.year-habit:nth-child(2)', opens: ['.week__name', '.week__schedule', '.year-grid', '.year-habit__count'], edits: [] },
]

function openView(view: string) {
  store([
    { name: 'Stretch' },
    { name: 'Run', unit: 'km', target: 5, log: { [TODAY]: 2 } },
  ])
  renderApp()
  click(buttonNamed(view))
}

describe('opening a habit from a row in Week, Month and Year', () => {
  describe.each(VIEWS)('$view', ({ view, row, opens, edits }) => {
    it('opens the habit from a click on the row itself', () => {
      openView(view)
      click($(row))
      expect(page()).toBe('Run')
    })

    it.each(opens)('opens the habit from a click on %s', (target) => {
      openView(view)
      click($(row).querySelector<HTMLElement>(target)!)
      expect(page()).toBe('Run')
    })

    if (edits.length) {
      it.each(edits)('stays put for a click on %s', (target) => {
        openView(view)
        click($(target))
        expect(page()).toBeNull()
      })
    }

    it('keeps the name as the focusable button that opens the habit', () => {
      openView(view)
      const name = $(row).querySelector<HTMLButtonElement>('button.week__name')!
      expect(name.textContent).toBe('Run, open its page')
      name.focus()
      expect(document.activeElement).toBe(name)
    })

    it('does not open the habit when a drag selected text in the row', () => {
      openView(view)
      window.getSelection()!.selectAllChildren($(row).querySelector('.week__schedule')!)
      click($(row))
      expect(page()).toBeNull()
    })
  })

  it('does not open the habit when a drag inside an amount ended on the row', () => {
    openView('Week')
    const amount = $<HTMLInputElement>('.week__row:nth-child(2) input')
    amount.focus()
    amount.value = '12'
    amount.setSelectionRange(0, 2)
    click($('.week__row:nth-child(2)'))
    expect(page()).toBeNull()
  })

  it('does not open a Today habit when a drag selected text in its row', () => {
    store([{ name: 'Read' }])
    renderApp()
    window.getSelection()!.selectAllChildren($('.habit__meta'))
    click($('.habit'))
    expect(page()).toBeNull()
    window.getSelection()!.removeAllRanges()
    click($('.habit'))
    expect(page()).toBe('Read')
  })
})

import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, setupApp, TODAY, type } from './testing'

setupApp()

// TODAY is Monday 15 August 2022; the habits started on 1 August.
function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const saved = (name: string): Record<string, number> =>
  (JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Habit[]).find((habit) => habit.name === name)!.log
const days = () => [...document.querySelectorAll<HTMLButtonElement>('.month-cal button')]
const editorCell = (label: string) => $<HTMLElement>(`.day-editor [aria-label="${label}"]`)
const leave = (input: HTMLElement) => act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))

describe('month view', () => {
  it('opens on this month with today picked; every past and current day is a button, later days are not', () => {
    store([{ name: 'Stretch', category: 'Health', log: { '2022-08-02': 1 } }])
    renderApp()
    click(buttonNamed('Month'))

    expect($('h1').textContent).toBe('August 2022')
    expect(days()).toHaveLength(15)
    expect(document.querySelectorAll('.month-day--later')).toHaveLength(16)
    expect(days().at(-1)!.getAttribute('aria-pressed')).toBe('true')
    expect(days().filter((day) => day.getAttribute('aria-current') === 'date')).toEqual([days().at(-1)])
    expect(days()[1].getAttribute('aria-label')).toBe('Tuesday 2 August, 1 of 1 done, done in Health')
    expect(days()[2].getAttribute('aria-label')).toBe('Wednesday 3 August, 0 of 1 done')
    // Stats leaves today's open habits out of its tally; the label still names them.
    expect(days().at(-1)!.getAttribute('aria-label')).toBe('Monday 15 August, 1 still open')
    expect($('#day-editor-title').textContent).toBe('Monday 15 August')
    expect(buttonNamed('Later').disabled).toBe(true)
    expect(buttonNamed('Earlier').disabled).toBe(true)
    expect($('.month-legend').textContent).toBe('LessMore')
  })

  it('edits the picked day with the same cells and records as Week', () => {
    store([
      { name: 'Stretch' },
      { name: 'Read', unit: 'pages', target: 20 },
    ])
    renderApp()
    click(buttonNamed('Month'))
    click(days()[2])
    expect($('#day-editor-title').textContent).toBe('Wednesday 3 August')

    click(editorCell('Stretch, Wednesday 3 August'))
    expect(saved('Stretch')).toEqual({ '2022-08-03': 1 })
    const pages = editorCell('Read, Wednesday 3 August (pages)') as HTMLInputElement
    type(pages, '12,5')
    leave(pages)
    expect(saved('Read')).toEqual({ '2022-08-03': 12.5 })

    // Week shows the same records on the same day.
    click(buttonNamed('Week'))
    expect(document.querySelector('[class*="legend"]')).toBeNull()
    click(buttonNamed('Earlier'))
    click(buttonNamed('Earlier'))
    expect($<HTMLElement>('.week [aria-label="Stretch, Wednesday 3 August"]').getAttribute('aria-pressed')).toBe('true')
    expect($('.week [aria-label="Read, Wednesday 3 August (pages)"]')).toHaveProperty('value', '12.5')
  })

  it('shows a cross or a 0 on a due day left empty, and says so', () => {
    store([
      { name: 'Stretch' },
      { name: 'Read', unit: 'pages', target: 20 },
      { name: 'Run', days: [1] },
    ])
    renderApp()
    click(buttonNamed('Month'))
    click(days()[2])
    const described = (cell: HTMLElement) => document.getElementById(cell.getAttribute('aria-describedby') ?? '')?.textContent ?? null

    const stretch = editorCell('Stretch, Wednesday 3 August')
    expect(stretch.querySelector('.week-cell__cross')).not.toBeNull()
    expect(described(stretch)).toBe('not done')
    const pages = editorCell('Read, Wednesday 3 August (pages)') as HTMLInputElement
    expect(pages.placeholder).toBe('0')
    expect(pages.value).toBe('')
    expect(described(pages)).toBe('0')
    // Wednesday is not one of Run's days, so its cell stays as it was.
    const off = editorCell('Run, Wednesday 3 August not scheduled')
    expect(off.querySelector('.week-cell__cross')).toBeNull()
    expect(described(off)).toBeNull()

    click(stretch)
    expect(stretch.querySelector('.week-cell__cross')).toBeNull()
    expect(described(stretch)).toBeNull()
    type(pages, '0')
    leave(pages)
    expect(document.querySelector('.amount-error')).toBeNull()
    expect(saved('Read')).toEqual({})
    type(pages, '4')
    leave(pages)
    expect(described(pages)).toBeNull()
    expect(saved('Stretch')).toEqual({ '2022-08-03': 1 })
    expect(saved('Run')).toEqual({})

    // Later days of the week stay blank.
    click(buttonNamed('Week'))
    const later = document.querySelectorAll('.week-cell--later')
    expect(later.length).toBeGreaterThan(0)
    for (const cell of later) {
      expect(cell.querySelector('.week-cell__cross, input')).toBeNull()
    }
  })

  it('keeps the saved amount on a bad entry and says so', () => {
    store([{ name: 'Read', unit: 'pages', target: 20, log: { [TODAY]: 4 } }])
    renderApp()
    click(buttonNamed('Month'))
    const pages = editorCell('Read, Monday 15 August (pages)') as HTMLInputElement
    type(pages, 'lots')
    leave(pages)
    expect(saved('Read')).toEqual({ [TODAY]: 4 })
    expect(pages.getAttribute('aria-invalid')).toBe('true')
    expect($('#day-error').getAttribute('role')).toBe('alert')
  })

  it('steps back to the oldest habit’s first month, picking its last day', () => {
    store([{ name: 'Stretch', log: { '2022-06-20': 1 } }])
    renderApp()
    click(buttonNamed('Month'))
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('July 2022')
    expect($('#day-editor-title').textContent).toBe('Sunday 31 July')
    expect(days()).toHaveLength(31)
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('June 2022')
    expect(buttonNamed('Earlier').disabled).toBe(true)
    expect(document.activeElement).toBe(buttonNamed('Later'))
    click(buttonNamed('This month'))
    expect($('h1').textContent).toBe('August 2022')
    expect(document.activeElement).toBe(buttonNamed('Earlier'))
  })

  it('hides This month on the current month, keeping its place, and shortens the title on phones', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    store([{ name: 'Stretch', log: { '2022-06-20': 1 } }])
    renderApp()
    click(buttonNamed('Month'))
    expect($('h1').textContent).toBe('Aug 2022')
    expect($('.period-now')).toHaveProperty('hidden', true)
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('Jul 2022')
    expect($('.period-now')).toHaveProperty('hidden', false)
  })

  it('switches phones between the calendar and the habits, keeping the choice from month to month', () => {
    store([{ name: 'Stretch', log: { '2022-06-20': 1 } }])
    renderApp()
    click(buttonNamed('Month'))
    const part = () => $('.month-view').dataset.part
    const pressed = () => [buttonNamed('Calendar'), buttonNamed('By habit')].map((button) => button.getAttribute('aria-pressed'))
    expect([part(), ...pressed()]).toEqual(['calendar', 'true', 'false'])
    click(buttonNamed('By habit'))
    expect([part(), ...pressed()]).toEqual(['habits', 'false', 'true'])
    click(buttonNamed('Earlier'))
    expect(part()).toBe('habits')
    click(buttonNamed('Calendar'))
    expect(part()).toBe('calendar')
    click(buttonNamed('By habit'))
    click(buttonNamed('Week'))
    click(buttonNamed('Month'))
    expect(part()).toBe('calendar')
  })

  it('lists each habit across the month with its due days done', () => {
    store([{ name: 'Stretch', log: { '2022-08-02': 1, '2022-08-03': 1 } }])
    renderApp()
    click(buttonNamed('Month'))
    expect($('.habit-days tbody tr').textContent).toBe('Stretch, open its page2 of 14')
    expect(document.querySelectorAll('.habit-days__day')).toHaveLength(31)
  })

  describe('habits by day rows', () => {
    const page = () => document.querySelector('#habit-detail-title')?.textContent ?? null
    const open = () => {
      store([{ name: 'Stretch' }, { name: 'Run' }])
      renderApp()
      click(buttonNamed('Month'))
    }

    it('opens the habit from a click on its row', () => {
      open()
      click($('.habit-days__row:nth-child(2)'))
      expect(page()).toBe('Run')
    })

    it.each(['.habit-days__days', '.habit-days__count'])('opens the habit from a click on %s', (target) => {
      open()
      click($(`.habit-days__row:nth-child(2) ${target}`))
      expect(page()).toBe('Run')
    })

    it('has a focusable button named for the habit that opens it', () => {
      open()
      const name = $<HTMLButtonElement>('.habit-days__row:nth-child(2) button.week__name')
      expect(name.textContent).toBe('Run, open its page')
      name.focus()
      expect(document.activeElement).toBe(name)
      click(name)
      expect(page()).toBe('Run')
    })

    it('does not open the habit when a drag selected text in the row', () => {
      open()
      window.getSelection()!.selectAllChildren($('.habit-days__row:nth-child(2) .habit-days__count'))
      click($('.habit-days__row:nth-child(2)'))
      expect(page()).toBeNull()
      window.getSelection()!.removeAllRanges()
    })
  })
})

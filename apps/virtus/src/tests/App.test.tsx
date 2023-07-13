import { act } from 'react'
import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import {
  $,
  addHabit,
  buttonNamed,
  choose,
  click,
  habitNames,
  openNewHabit,
  renderApp,
  setupApp,
  submit,
  TODAY,
  type,
  unmount,
} from './testing'

setupApp()

const saved = (): Habit[] => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
const section = (id: string) => [...document.querySelectorAll(`[aria-labelledby="${id}"] .habit__name`)].map((n) => n.textContent)
const checkbox = (name: string) =>
  [...document.querySelectorAll<HTMLInputElement>('.habit__check')].find(
    (box) => document.getElementById(box.getAttribute('aria-labelledby')!)?.textContent === name,
  )!

// Today's overview figure as read: "1 of 2" then "done today".
const figure = () => `${$('.ui-overview__value').textContent} ${$('.ui-overview__caption').textContent}`
const openFilters = () => click(buttonNamed(/^Search and filter/))

function store(habits: Partial<Habit>[]) {
  const base = { category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

describe('Virtus', () => {
  it('stays on this device without a Supabase project: no sign-in, no sync notice, preferences in the account panel', () => {
    renderApp()
    addHabit('Read')
    expect([...document.querySelectorAll('button')].some((b) => b.textContent === 'Sign in')).toBe(false)
    act(() => document.querySelector<HTMLButtonElement>('#account-button')!.click())
    expect(document.querySelector('dialog')?.textContent).toContain('Account unavailable in this build.')
    expect([...document.querySelectorAll('dialog label')].map((label) => label.textContent)).toEqual(['Language', 'Accent'])
    expect(document.querySelector('.sync-notice')).toBeNull()
    expect(saved().map((habit) => habit.name)).toEqual(['Read'])
  })

  it('starts with the empty state and no demo habits', () => {
    renderApp()
    expect($('#empty-title').textContent).toBe('No habits yet.')
    expect(habitNames()).toEqual([])
    expect(document.querySelector('[role="progressbar"]')).toBeNull()
  })

  describe('adding', () => {
    it('adds a daily yes/no habit to the top from the New habit dialog and returns focus to its button', () => {
      renderApp()
      addHabit('Stretch')
      addHabit('  Read  ')

      expect(section('section-due')).toEqual(['Read', 'Stretch'])
      expect(document.querySelector('#add-habit')).toBeNull()
      expect(document.activeElement).toBe($('#new-habit'))
      expect(figure()).toBe('0 of 2 done today')
      expect(saved().map((habit) => habit.name)).toEqual(['Read', 'Stretch'])
    })

    it('opens New habit from the header button and the phone pill, and Cancel adds nothing', () => {
      renderApp()
      expect($('#new-habit').textContent).toBe('New habit')
      click($('.ui-create-pill'))
      expect($('#new-habit-title').textContent).toBe('New habit')
      expect(document.activeElement).toBe($('#add-habit'))
      type($<HTMLInputElement>('#add-habit'), 'Not kept')
      click(buttonNamed('Cancel'))
      expect(document.querySelector('dialog')).toBeNull()
      expect(saved()).toEqual([])
      expect(document.activeElement).toBe($('#new-habit'))
    })

    it('refuses a habit without a name, again on each submit', () => {
      renderApp()
      openNewHabit()
      submit($<HTMLFormElement>('dialog form'))
      const first = $('#add-habit-error')
      submit($<HTMLFormElement>('dialog form'))

      expect(habitNames()).toEqual([])
      expect($('#add-habit').getAttribute('aria-invalid')).toBe('true')
      expect($('#add-habit-error').textContent).toBe('Name the habit first.')
      expect($('#add-habit-error')).not.toBe(first)
    })

    it('adds a numeric habit on some days from the dialog settings', () => {
      renderApp()
      openNewHabit()
      expect($('label[for="add-schedule"]').textContent).toBe('Repeats')
      expect([...$<HTMLSelectElement>('#add-schedule').options].map((option) => option.text)).toEqual(['Every day', 'On chosen days'])
      expect($('label[for="add-kind"]').textContent).toBe('Log as')
      expect([...$<HTMLSelectElement>('#add-kind').options].map((option) => option.text)).toEqual(['Done or not', 'An amount'])
      choose($<HTMLSelectElement>('#add-schedule'), 'some')
      click($('.days__day[aria-label="Monday"]'))
      click($('.days__day[aria-label="Wednesday"]'))
      choose($<HTMLSelectElement>('#add-kind'), 'amount')
      type($<HTMLInputElement>('#add-unit'), 'pages')
      type($<HTMLInputElement>('#add-target'), '20')
      type($<HTMLInputElement>('#add-category'), 'Learning')
      addHabit('Read')

      expect(saved()[0]).toMatchObject({ name: 'Read', category: 'Learning', days: [1, 3], unit: 'pages', target: 20 })
      expect(document.querySelector('#add-habit')).toBeNull()
      expect($('.habit__meta').textContent).toContain('Mon, Wed')
    })

    it('keeps the dialog open to show a settings error', () => {
      renderApp()
      openNewHabit()
      choose($<HTMLSelectElement>('#add-kind'), 'amount')
      addHabit('Read')

      expect(saved()).toEqual([])
      expect($<HTMLInputElement>('#add-habit').value).toBe('Read')
      expect($('#add-unit-error').textContent).toBe('Name the unit, like pages or minutes.')
    })
  })

  describe('checking in', () => {
    it('moves a habit to Done today and back, keeping focus on its checkbox', () => {
      renderApp()
      addHabit('Stretch')
      click(checkbox('Stretch'))

      expect(section('section-due')).toEqual([])
      expect(section('section-done')).toEqual(['Stretch'])
      expect(checkbox('Stretch').checked).toBe(true)
      expect(document.activeElement).toBe(checkbox('Stretch'))
      expect(saved()[0].log).toEqual({ [TODAY]: 1 })
      expect(figure()).toBe('1 of 1 done today')

      click(checkbox('Stretch'))
      expect(section('section-due')).toEqual(['Stretch'])
      expect(saved()[0].log).toEqual({})
    })

    it('lists habits that are not due today apart, and counts a bonus check-in as done', () => {
      store([{ name: 'Weekend run', days: [0, 6] }, { name: 'Daily' }])
      renderApp()
      expect(section('section-not-due')).toEqual(['Weekend run'])
      expect(figure()).toBe('0 of 1 done today')

      click(checkbox('Weekend run'))
      expect(section('section-done')).toEqual(['Weekend run'])
      expect(figure()).toBe('0 of 1 done today')
    })

    describe('amount habits', () => {
      const mark = () => $<HTMLButtonElement>('#habit-h0-control')
      // The log button's name; its visible figure ("12/20") is hidden from assistive tech.
      const markLabel = () => mark().querySelector('.habit__log-label')!.textContent
      const dialog = () => document.querySelector('dialog')
      const logAmount = (amount: string) => {
        click(mark())
        type($<HTMLInputElement>('#log-amount'), amount)
        submit($<HTMLFormElement>('dialog form'))
      }

      it('keeps the row compact: its check is a button that opens a labelled log dialog', () => {
        store([{ name: 'Read', unit: 'pages', target: 20 }])
        renderApp()
        expect(document.querySelector('.habit input, .habit form')).toBeNull()
        expect(mark().tagName).toBe('BUTTON')
        expect(mark().getAttribute('aria-haspopup')).toBe('dialog')
        expect(markLabel()).toBe('Log pages for “Read”, nothing logged today')
        expect($('.habit__amount').textContent).toBe('0 / 20 pages')

        click(mark())
        expect(document.getElementById(dialog()!.getAttribute('aria-labelledby')!)!.textContent).toBe('Log “Read”')
        expect(document.activeElement).toBe($('#log-amount'))
        expect(dialog()!.querySelector('.amount__clear')).toBeNull()

        type($<HTMLInputElement>('#log-amount'), '5')
        click(buttonNamed('Cancel'))
        expect(dialog()).toBeNull()
        expect(saved()[0].log).toEqual({})
        expect(document.activeElement).toBe(mark())
      })

      it('adds to today, shows partial progress and completes only at the target', () => {
        store([{ name: 'Read', unit: 'pages', target: 20 }])
        renderApp()

        logAmount('12')
        expect(dialog()).toBeNull()
        expect(section('section-due')).toEqual(['Read'])
        expect(mark().classList).toContain('habit__log--partial')
        expect(markLabel()).toBe('Log pages for “Read”, 12 / 20 pages today, below target')
        expect(document.activeElement).toBe(mark())

        logAmount('8')
        expect(section('section-done')).toEqual(['Read'])
        expect(saved()[0].log).toEqual({ [TODAY]: 20 })
        expect(mark().classList).toContain('habit__log--done')
        expect(markLabel()).toBe('Log pages for “Read”, 20 / 20 pages today, target met')
        expect(document.activeElement).toBe(mark())

        click(mark())
        click(buttonNamed('Clear today'))
        expect(saved()[0].log).toEqual({})
        expect(section('section-due')).toEqual(['Read'])
        expect(mark().classList).toContain('habit__log--none')
        expect(document.activeElement).toBe(mark())
      })

      it('takes a point or a comma and adds decimals without float noise', () => {
        store([{ name: 'Run', unit: 'km', target: null }])
        renderApp()
        logAmount('0,1')
        logAmount('0.2')
        expect(saved()[0].log).toEqual({ [TODAY]: 0.3 })
        expect(mark().classList).toContain('habit__log--done')
        expect(markLabel()).toBe('Log km for “Run”, 0.3 km today, logged')
      })

      it.each(['', '0', '-3', '1.234', '1,234.5', '1e3', '0x10', '1000001', 'abc'])('refuses %j inline and keeps the dialog open', (amount) => {
        store([{ name: 'Read', unit: 'pages', target: null, log: { [TODAY]: 2 } }])
        renderApp()
        logAmount(amount)

        expect(saved()[0].log).toEqual({ [TODAY]: 2 })
        expect(dialog()).not.toBeNull()
        const input = $<HTMLInputElement>('#log-amount')
        expect(input.getAttribute('aria-invalid')).toBe('true')
        expect(input.getAttribute('aria-describedby')).toContain('log-amount-error')
        expect($('#log-amount-error').textContent).toBe('Use a number from 0.01 to 1,000,000.')
      })
    })

    it('shows the current streak, with a note at a milestone', () => {
      store([{ name: 'Stretch', log: { '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1 } }])
      renderApp()
      expect($('.habit__streak').textContent).toBe('3 day streak · milestone')
      click(checkbox('Stretch'))
      expect($('.habit__streak').textContent).toBe('4 day streak')
    })
  })

  describe('deleting', () => {
    it('removes a habit, moves focus to the next row and undoes the delete in place', () => {
      renderApp()
      addHabit('C')
      addHabit('B')
      addHabit('A')
      click(buttonNamed('Delete “B”'))

      expect(habitNames()).toEqual(['A', 'C'])
      expect(document.activeElement).toBe(checkbox('C'))
      expect($('.undo').textContent).toContain('Deleted “B” and its history.')

      click(buttonNamed('Undo'))
      expect(habitNames()).toEqual(['A', 'B', 'C'])
      expect(saved().map((habit) => habit.name)).toEqual(['A', 'B', 'C'])
      expect(document.activeElement).toBe(checkbox('B'))
      expect($('.undo').textContent).toBe('')
    })

    it('moves focus to the New habit button when the last habit goes', () => {
      renderApp()
      addHabit('Only')
      click(buttonNamed('Delete “Only”'))
      expect(document.activeElement).toBe($('#new-habit'))
      expect($('#empty-title')).toBeTruthy()
    })
  })

  describe('persistence', () => {
    it('restores habits and check-ins after a reload', () => {
      renderApp()
      addHabit('Stretch')
      click(checkbox('Stretch'))
      unmount()

      renderApp()
      expect(section('section-done')).toEqual(['Stretch'])
    })

    it('says so when the browser refuses to save', () => {
      renderApp()
      const setItem = Storage.prototype.setItem
      Storage.prototype.setItem = () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      }
      try {
        addHabit('Stretch')
      } finally {
        Storage.prototype.setItem = setItem
      }
      expect($('.notice').textContent).toContain('Couldn’t save on this device.')
      expect(habitNames()).toEqual(['Stretch'])
    })
  })
})

describe('editing', () => {
  const dialog = () => document.querySelector('dialog')

  it('edits the settings in a dialog, keeps the check-ins and returns focus', () => {
    store([{ name: 'Read', log: { [TODAY]: 1 } }])
    renderApp()
    click(buttonNamed('Edit “Read”'))

    expect(dialog()?.open).toBe(true)
    expect(document.activeElement).toBe($('#edit-name'))
    expect($<HTMLInputElement>('#edit-name').value).toBe('Read')
    type($<HTMLInputElement>('#edit-name'), 'Read fiction')
    type($<HTMLInputElement>('#edit-category'), 'Learning')
    choose($<HTMLSelectElement>('#edit-schedule'), 'some')
    click($('.days__day[aria-label="Monday"]'))
    submit($<HTMLFormElement>('.dialog__body'))

    expect(dialog()).toBeNull()
    expect(saved()[0]).toMatchObject({ name: 'Read fiction', category: 'Learning', days: [1], log: { [TODAY]: 1 } })
    expect(document.activeElement).toBe($('#habit-h0-edit'))
  })

  it('refuses an empty name and keeps the dialog open', () => {
    store([{ name: 'Read' }])
    renderApp()
    click(buttonNamed('Edit “Read”'))
    type($<HTMLInputElement>('#edit-name'), ' ')
    submit($<HTMLFormElement>('.dialog__body'))

    expect(dialog()?.open).toBe(true)
    expect($('#edit-name-error').textContent).toBe('Name the habit first.')
    expect(saved()[0].name).toBe('Read')
  })

  it('discards changes on Cancel and when the dialog closes with Esc', () => {
    store([{ name: 'Read' }])
    renderApp()
    click(buttonNamed('Edit “Read”'))
    type($<HTMLInputElement>('#edit-name'), 'Changed')
    click(buttonNamed('Cancel'))
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe($('#habit-h0-edit'))

    click(buttonNamed('Edit “Read”'))
    type($<HTMLInputElement>('#edit-name'), 'Changed')
    // The browser fires close after Esc.
    act(() => {
      dialog()!.dispatchEvent(new Event('close'))
    })
    expect(dialog()).toBeNull()
    expect(saved()[0].name).toBe('Read')
  })
})

describe('finding and views', () => {
  function seed() {
    store([
      { name: 'Run', category: 'Fitness', createdAt: '2022-08-03T08:00:00.000Z', log: { '2022-08-14': 1 } },
      { name: 'Meditate', category: 'Mindfulness', createdAt: '2022-08-02T08:00:00.000Z', log: { '2022-08-13': 1, '2022-08-14': 1 } },
      { name: 'Journal', category: 'Mindfulness', createdAt: '2022-08-01T08:00:00.000Z' },
    ])
  }

  it('searches names and categories, and clears a search with no match', () => {
    seed()
    renderApp()
    openFilters()
    type($<HTMLInputElement>('#search'), 'mind')
    expect(habitNames()).toEqual(['Meditate', 'Journal'])

    type($<HTMLInputElement>('#search'), 'swim')
    expect($('#empty-title').textContent).toBe('No habits match.')
    click(buttonNamed('Clear search and category'))
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])
  })

  it('filters by category chip and sorts', () => {
    seed()
    renderApp()
    openFilters()
    click(buttonNamed('Fitness'))
    expect(habitNames()).toEqual(['Run'])
    click(buttonNamed('All'))

    choose($<HTMLSelectElement>('#sort'), 'name')
    expect(habitNames()).toEqual(['Journal', 'Meditate', 'Run'])
    choose($<HTMLSelectElement>('#sort'), 'streak')
    expect(habitNames()).toEqual(['Meditate', 'Run', 'Journal'])
  })

  it('drops a category filter once its last habit is gone', () => {
    seed()
    renderApp()
    openFilters()
    click(buttonNamed('Fitness'))
    click(buttonNamed('Delete “Run”'))
    expect(habitNames()).toEqual(['Meditate', 'Journal'])
    expect(document.activeElement).toBe($('#new-habit'))
  })

  it('offers Today, Week and Stats only, opens on Today and shows no best-streak label on rows', () => {
    seed()
    renderApp()

    expect([...document.querySelectorAll('.ui-view-tab')].map((tab) => tab.textContent)).toEqual(['Today', 'Week', 'Stats'])
    expect($('.ui-view-tab[aria-current="true"]').textContent).toBe('Today')
    const meta = [...document.querySelectorAll('.habit__meta')].map((line) => line.textContent)
    expect(meta.some((line) => line?.includes('2 day streak'))).toBe(true)
    expect(meta.some((line) => line?.includes('Best'))).toBe(false)
  })

  it('focuses the New habit button when the very last habit goes, and the row after an undo from Week', () => {
    store([{ name: 'Only' }])
    renderApp()
    click(buttonNamed('Delete “Only”'))
    expect(document.activeElement).toBe($('#new-habit'))
    click(buttonNamed('Week'))
    click(buttonNamed('Undo'))
    expect(document.activeElement).toBe($('#habit-h0-control'))
  })

  it('keeps focus on the current tab after an undo from Stats', () => {
    store([{ name: 'Only' }])
    renderApp()
    click(buttonNamed('Delete “Only”'))
    click(buttonNamed('Stats'))
    click(buttonNamed('Undo'))
    expect(document.activeElement).toBe(buttonNamed('Stats'))
  })

  it('keeps the search across views and focuses the New habit button when the last match goes', () => {
    seed()
    renderApp()
    openFilters()
    type($<HTMLInputElement>('#search'), 'run')
    click(buttonNamed('Week'))
    click(buttonNamed('Today'))
    expect(habitNames()).toEqual(['Run'])
    click(buttonNamed('Delete “Run”'))
    expect(document.activeElement).toBe($('#new-habit'))
  })
})

describe('search and filter toggle', () => {
  function seed() {
    store([
      { name: 'Run', category: 'Fitness', createdAt: '2022-08-03T08:00:00.000Z' },
      { name: 'Meditate', category: 'Mindfulness', createdAt: '2022-08-02T08:00:00.000Z' },
      { name: 'Journal', category: 'Mindfulness', createdAt: '2022-08-01T08:00:00.000Z' },
    ])
  }
  const toggle = () => $('#filters-toggle')
  const panel = () => $('#filters-panel')
  const escape = (target: Element) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    act(() => { target.dispatchEvent(event) })
    return event
  }

  it('starts closed and names the panel it controls', () => {
    seed()
    renderApp()
    expect(toggle().textContent).toBe('Search and filter')
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(toggle().getAttribute('aria-controls')).toBe('filters-panel')
    expect(panel().hidden).toBe(true)
    expect(panel().getAttribute('role')).toBe('search')
    openFilters()
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(panel().hidden).toBe(false)
  })

  it('keeps values and the filtered list while closed, and counts the search but not the chip or sort', () => {
    seed()
    renderApp()
    openFilters()
    choose($<HTMLSelectElement>('#sort'), 'name')
    expect(toggle().textContent).toBe('Search and filter')
    click(buttonNamed('Mindfulness'))
    expect(toggle().textContent).toBe('Search and filter')
    type($<HTMLInputElement>('#search'), 'med')
    expect(toggle().textContent).toBe('Search and filter, 1 active')

    click(toggle())
    expect(panel().hidden).toBe(true)
    expect(habitNames()).toEqual(['Meditate'])
    expect(toggle().textContent).toBe('Search and filter, 1 active')

    click(toggle())
    expect($<HTMLInputElement>('#search').value).toBe('med')
    expect(buttonNamed('Mindfulness').getAttribute('aria-pressed')).toBe('true')
    expect($<HTMLSelectElement>('#sort').value).toBe('name')

    type($<HTMLInputElement>('#search'), '   ')
    expect(toggle().textContent).toBe('Search and filter')
  })

  it('closes on Escape from inside the panel, returns focus to the toggle and keeps the search', () => {
    seed()
    renderApp()
    openFilters()
    const search = $<HTMLInputElement>('#search')
    type(search, 'run')
    search.focus()
    const event = escape(search)
    expect(event.defaultPrevented).toBe(true)
    expect(panel().hidden).toBe(true)
    expect(document.activeElement).toBe(toggle())
    expect(search.value).toBe('run')
    expect(habitNames()).toEqual(['Run'])
  })

  it('stays as it was across views', () => {
    seed()
    renderApp()
    openFilters()
    click(buttonNamed('Week'))
    click(buttonNamed('Today'))
    expect(panel().hidden).toBe(false)
    click(toggle())
    click(buttonNamed('Stats'))
    click(buttonNamed('Today'))
    expect(panel().hidden).toBe(true)
  })

  it('focuses the New habit button when the last match goes while it is closed', () => {
    seed()
    renderApp()
    openFilters()
    type($<HTMLInputElement>('#search'), 'run')
    click(toggle())
    click(buttonNamed('Delete “Run”'))
    expect(document.activeElement).toBe($('#new-habit'))
    expect(toggle().textContent).toBe('Search and filter, 1 active')
  })
})

describe('Today on Desk', () => {
  const fact = (name: string) =>
    [...document.querySelectorAll('.virtus-facts__row')].find((row) => row.querySelector('dt')?.textContent === name)?.querySelector('dd')?.textContent

  it('shows a figure, streak, week rates and bars that agree with the rows', () => {
    // Monday 15 August; every habit started on 1 August.
    store([
      { name: 'Read', log: { '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1, [TODAY]: 1 } },
      { name: 'Walk', log: { '2022-08-14': 1 } },
      { name: 'Gym', days: [3] },
    ])
    renderApp()

    expect($('.ui-title-row__title').textContent).toBe('Today')
    expect(section('section-done')).toEqual(['Read'])
    expect(section('section-due')).toEqual(['Walk'])
    expect(section('section-not-due')).toEqual(['Gym'])
    // Due today: Read and Walk; done: Read.
    expect(figure()).toBe('1 of 2 done today')
    expect($<HTMLElement>('.ui-overview__meter > span').style.width).toBe('50%')
    expect(fact('Longest streak')).toBe('Read · 4 days')
    // This week is today alone: Read done, Walk still open.
    expect(fact('This week')).toBe('100%')
    // Mon 8 to Sun 14: Read 3 of 7, Walk 1 of 7, Gym 0 of 1 (Wednesday) = 4 of 15.
    expect(fact('Last week')).toBe('27%')
    expect($('.virtus-side .chart__day[aria-current="date"] .visually-hidden').textContent).toBe('Monday: 1 of 1 done')

    click(checkbox('Walk'))
    expect(figure()).toBe('2 of 2 done today')
    expect(section('section-done')).toEqual(['Read', 'Walk'])
  })

  it('reads 0 due today without a meter when nothing is due, and has no column outside Today', () => {
    store([{ name: 'Gym', days: [3] }])
    renderApp()
    expect(figure()).toBe('0 due today')
    expect(document.querySelector('.ui-overview__meter')).toBeNull()
    expect(fact('Longest streak')).toBe('—')
    click(buttonNamed('Week'))
    expect(document.querySelector('.virtus-side')).toBeNull()
    expect($('.ui-title-row__title').textContent).toBe('Week')
  })

  it('shows category chips without opening Search and filter', () => {
    store([{ name: 'Run', category: 'Fitness' }, { name: 'Read', category: 'Learning' }])
    renderApp()
    const chips = $('[role="group"][aria-label="Category"]')
    expect([...chips.querySelectorAll('button')].map((chip) => chip.textContent)).toEqual(['All', 'Fitness', 'Learning'])
    expect($('#filters-panel').hidden).toBe(true)
    expect($('#filters-panel').querySelector('[aria-label="Category"]')).toBeNull()
    click(buttonNamed('Fitness'))
    expect(habitNames()).toEqual(['Run'])
    expect(buttonNamed('Fitness').getAttribute('aria-pressed')).toBe('true')
    expect(buttonNamed('All').getAttribute('aria-pressed')).toBe('false')
  })

  describe('amount steppers', () => {
    const more = () => $<HTMLButtonElement>('#habit-h0-more')
    const less = () => $<HTMLButtonElement>('#habit-h0-less')

    it('adds and takes away one unit, keeping focus on the stepper and the log dialog on the figure', () => {
      store([{ name: 'Water', unit: 'glasses', target: 8, log: { [TODAY]: 6.5 } }])
      renderApp()
      expect(more().textContent).toBe('One more for “Water” (glasses)')
      expect($('#habit-h0-control .habit__figure').textContent).toBe('6.5/8')

      click(more())
      expect(saved()[0].log).toEqual({ [TODAY]: 7.5 })
      expect(document.activeElement).toBe(more())
      click(more())
      expect(saved()[0].log).toEqual({ [TODAY]: 8.5 })
      // Reaching the target moves the row to Done; focus follows it.
      expect(section('section-done')).toEqual(['Water'])
      expect(document.activeElement).toBe(more())
      expect(figure()).toBe('1 of 1 done today')

      click(less())
      expect(saved()[0].log).toEqual({ [TODAY]: 7.5 })
      expect(document.activeElement).toBe(less())

      click($('#habit-h0-control'))
      expect(document.querySelector('dialog')).not.toBeNull()
    })

    it('clears the day at nothing logged, then disables one less and moves focus to the figure', () => {
      store([{ name: 'Water', unit: 'glasses', target: 8, log: { [TODAY]: 0.5 } }])
      renderApp()
      click(less())
      expect(saved()[0].log).toEqual({})
      expect(less().disabled).toBe(true)
      expect(document.activeElement).toBe($('#habit-h0-control'))
      expect($('#habit-h0-control .habit__figure').textContent).toBe('0/8')
    })
  })
})

describe('category colours', () => {
  const tone = (element: Element | null | undefined) => element?.getAttribute('data-category-tone')
  const row = (name: string) => [...document.querySelectorAll('.habit')].find((item) => item.querySelector('.habit__name')?.textContent === name)
  const rowMarker = (name: string) => row(name)?.querySelector('.category-marker')
  // The dot leads the row; the category it stands for is the first part of the meta line.
  const rowCategory = (name: string) => row(name)?.querySelector('.habit__meta > span')?.textContent
  const chipMarker = (category: string) => buttonNamed(category).querySelector('.category-marker')
  const statsFill = (category: string) =>
    [...document.querySelectorAll('.categories__row')].find((row) => row.querySelector('.categories__name')?.textContent === category)

  it('marks a category with the same tone in its rows, its chip and its stats bar, beside the name', () => {
    // Fitness and Health both prefer hue 3; Health, the later name, moves to the next free one.
    store([
      { name: 'Run', category: 'Fitness' },
      { name: 'Stretch', category: 'Health' },
      { name: 'Meditate', category: 'Mindfulness' },
      { name: 'Read' },
    ])
    renderApp()
    openFilters()

    expect([tone(rowMarker('Run')), tone(rowMarker('Stretch')), tone(rowMarker('Meditate')), tone(rowMarker('Read'))]).toEqual(['3', '4', '5', '0'])
    expect(tone(chipMarker('Fitness'))).toBe('3')
    expect(tone(chipMarker('Health'))).toBe('4')
    expect(tone(chipMarker('Mindfulness'))).toBe('5')
    expect(tone(chipMarker('General'))).toBe('0')
    for (const marker of document.querySelectorAll('.category-marker')) {
      expect(marker.getAttribute('aria-hidden')).toBe('true')
      expect(marker.textContent).toBe('')
    }
    expect(rowCategory('Run')).toBe('Fitness')

    click(buttonNamed('Stats'))
    expect([tone(statsFill('Fitness')), tone(statsFill('Health')), tone(statsFill('Mindfulness')), tone(statsFill('General'))]).toEqual(['3', '4', '5', '0'])
  })

  it('moves a habit to its new category’s tone everywhere when its category changes', () => {
    store([
      { name: 'Run', category: 'Fitness' },
      { name: 'Meditate', category: 'Mindfulness' },
    ])
    renderApp()
    click(buttonNamed('Edit “Run”'))
    type($<HTMLInputElement>('#edit-category'), '  mindfulness ')
    submit($<HTMLFormElement>('.dialog__body'))

    expect(tone(rowMarker('Run'))).toBe('5')
    expect(rowCategory('Run')).toBe('mindfulness')
    openFilters()
    expect(tone(chipMarker('mindfulness'))).toBe('5')
    expect(() => buttonNamed('Fitness')).toThrow()
    click(buttonNamed('Stats'))
    expect(tone(statsFill('mindfulness'))).toBe('5')
  })
})

describe('week and habit stats', () => {
  it('shows this week per habit and checks in today from the week', () => {
    store([
      { name: 'Stretch', log: { '2022-08-14': 1 } },
      { name: 'Read', unit: 'pages', target: 20, log: { [TODAY]: 12 } },
    ])
    renderApp()
    click(buttonNamed('Week'))

    const rows = [...document.querySelectorAll('.week tbody tr')]
    expect(rows.map((row) => row.querySelector('.week__name')?.textContent)).toEqual(['Stretch, show stats', 'Read, show stats'])
    expect(document.querySelectorAll('.week thead th[scope="col"]').length).toBe(8)
    expect(rows[1].textContent).toContain('Monday: not yet, 12 pages')
    expect(rows[1].querySelector('input')).toBeNull()

    click($('#habit-h0-control'))
    expect(saved()[0].log).toEqual({ '2022-08-14': 1, [TODAY]: 1 })
  })

  it('opens a habit’s stats from its row and returns focus on close', () => {
    store([{ name: 'Stretch', log: { '2022-08-13': 1, '2022-08-14': 1 } }])
    renderApp()
    click(buttonNamed('Stats for “Stretch”'))

    expect($('#stats-title').textContent).toBe('Stretch')
    const metrics = [...document.querySelectorAll('.metrics__item')].map((item) => item.textContent)
    expect(metrics).toEqual(['Strength19 / 100 out of 100', 'Current streak2', 'Best streak2', 'Check-ins2'])
    expect($('.strip__header').textContent).toContain('2 of 14 due days · 14%')
    const missed = Array.from({ length: 12 }, (_, i) => `${i + 1} Aug`).join(', ')
    expect($('.strip .visually-hidden').textContent).toBe(`Missed: ${missed}.`)

    click(buttonNamed('Close'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe($('#habit-h0-stats'))
  })
})

describe('habit strength', () => {
  it('reads as a figure out of 100 once a habit has 7 due days', () => {
    store([{ name: 'Walk', createdAt: '2022-08-08T08:00:00.000Z', log: { '2022-08-08': 1, '2022-08-09': 1, '2022-08-10': 1, '2022-08-11': 1, '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1 } }])
    renderApp()
    click(buttonNamed('Stats for “Walk”'))
    const lead = $('.metrics__item--lead')
    expect(lead.querySelector('dt')?.textContent).toBe('Strength')
    expect(lead.querySelector('.metrics__scale')?.getAttribute('aria-hidden')).toBe('true')
    expect(lead.querySelector('dd')?.textContent).toBe('100 / 100 out of 100')
  })

  it('waits for 7 due days before showing a figure', () => {
    store([{ name: 'Walk', createdAt: '2022-08-10T08:00:00.000Z', log: { '2022-08-10': 1, '2022-08-11': 1 } }])
    renderApp()
    click(buttonNamed('Stats for “Walk”'))
    expect($('.metrics__item--lead dd').textContent).toBe('Not enough days yet')
  })
})

describe('stats view', () => {
  it('says there is not enough data without habits', () => {
    renderApp()
    click(buttonNamed('Stats'))
    expect($('#empty-title').textContent).toBe('Not enough data yet.')
  })

  it('shows rates for the chosen range, the chart, the heatmap and badges', () => {
    store([
      { name: 'Stretch', category: 'Health', log: { '2022-08-13': 1, '2022-08-14': 1 } },
      { name: 'Call home', category: 'Social', days: [0], log: { '2022-08-14': 1 } },
    ])
    renderApp()
    click(buttonNamed('Stats'))

    const tiles = () => [...document.querySelectorAll('.ui-stat-strip__figure')].map((tile) => tile.textContent)
    expect($('.ui-title-row__title').textContent).toBe('Stats')
    expect($('label[for="stats-range"]').textContent).toBe('Range')
    expect([...$<HTMLSelectElement>('#stats-range').options].map((option) => option.text)).toEqual(['Last 7 days', 'Last 30 days', 'Last 90 days'])
    // 30 days from 17 July, both created on 1 August: Stretch 2 of 14, Call home 1 of 2.
    expect(tiles()[0]).toBe('Completion19%3 of 16 due days')
    expect(tiles()[2]).toBe('Current best2dStretch')
    choose($<HTMLSelectElement>('#stats-range'), '7')
    expect(tiles()[0]).toBe('Completion43%3 of 7 due days')
    expect($('[role="group"][aria-label="Last 7 days"] .ui-stat-strip')).toBeTruthy()

    expect([...document.querySelectorAll('.categories__row')].map((row) => row.textContent)).toEqual(['Health33%', 'Social100%'])
    expect(document.querySelectorAll('.chart__day')).toHaveLength(7)
    expect($('.chart__day:nth-child(7) .visually-hidden').textContent).toBe('Monday: 0 of 0 done')
    expect(document.querySelectorAll('.heatmap__grid .heatmap__cell')).toHaveLength(84)
    expect($('.heatmap__caption').textContent).toContain('3 of 16 due days done; every habit done on 2 days.')
    const rows = [...document.querySelectorAll('.heatmap tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    expect(rows).toHaveLength(12)
    expect(rows.slice(-3)).toEqual([
      ['1 Aug', '0 of 8', '0'],
      ['8 Aug', '3 of 8', '2'],
      ['15 Aug', '0 of 0', '0'],
    ])
    expect($('#stats-badges').closest('section')!.textContent).toContain('3 of 10')
  })
})

import { act } from 'react'
import { describe, expect, it } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY } from '../data/storage'
import {
  $,
  addHabit,
  buttonNamed,
  optionsOf,
  click,
  habitNames,
  openNewHabit,
  openStats,
  pick,
  renderApp,
  setupApp,
  submit,
  TODAY,
  type,
  unmount,
  editHabit,
  deleteHabit,
} from './testing'

setupApp()

const saved = (): Habit[] => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
const section = (id: string) => [...document.querySelectorAll(`[aria-labelledby="${id}"] .habit__name`)].map((n) => n.textContent)
const habitRow = (name: string) => [...document.querySelectorAll('.habit')].find((row) => row.querySelector('.habit__name')?.textContent === name)!
const checkbox = (name: string) => habitRow(name).querySelector<HTMLInputElement>('input[type="checkbox"]')!

// Today's overview figure as read: "1 of 2" then "done today".
const figure = () => `${$('.ui-overview__value').textContent} ${$('.ui-overview__caption').textContent}`
// A sidebar category row: its name, then the count.
const categoryRow = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.category-list__row')].find((row) => row.querySelector('.category-list__name')?.textContent === name)!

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
    expect([...document.querySelectorAll('dialog label')].map((label) => label.textContent)).toEqual(['Light', 'Dark', 'Match system', 'Language', 'Open Virtus on'])
    expect([...document.querySelectorAll('dialog button[aria-pressed]')].map((button) => button.textContent)).toEqual(['Cobalt', 'Terracotta', 'Violet'])
    expect(document.querySelector('.toast')).toBeNull()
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
      expect(figure()).toBe('0/2 daily habits done')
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
      expect(optionsOf($('#add-schedule'))).toEqual([
        'Every day',
        'On chosen days',
        'A number of times a week',
        'Every few days',
        'A weekly amount',
        'Monthly',
      ])
      expect($('label[for="add-kind"]').textContent).toBe('Log as')
      expect(optionsOf($('#add-kind'))).toEqual(['Done or not', 'An amount'])
      pick($('#add-schedule'), 'On chosen days')
      click($('.days__day[aria-label="Monday"]'))
      click($('.days__day[aria-label="Wednesday"]'))
      pick($('#add-kind'), 'An amount')
      type($<HTMLInputElement>('#add-unit'), 'pages')
      type($<HTMLInputElement>('#add-target'), '20')
      type($<HTMLInputElement>('#add-category'), 'Learning')
      addHabit('Read')

      expect(saved()[0]).toMatchObject({ name: 'Read', category: 'Learning', days: [1, 3], unit: 'pages', target: 20 })
      expect(document.querySelector('#add-habit')).toBeNull()
      expect($('.habit__meta').textContent).toContain('Mon, Wed')
    })

    it('refuses a target that is not digits, 6 integer digits and 2 decimals', () => {
      renderApp()
      openNewHabit()
      pick($('#add-kind'), 'An amount')
      const target = $<HTMLInputElement>('#add-target')
      type(target, '12,5')
      expect(target.value).toBe('12,5')
      for (const refused of ['12,5x', '1234567', '1.234']) {
        type(target, refused)
        expect(target.value).toBe('12,5')
        expect($('#add-target-error').textContent).toBe('Use up to 6 digits and 2 decimals.')
      }
      type(target, '123456.75')
      expect(target.value).toBe('123456.75')
      expect(document.querySelector('#add-target-error')).toBeNull()
    })

    it('adds habits on each new schedule from the dialog', () => {
      renderApp()
      openNewHabit()
      pick($('#add-schedule'), 'A number of times a week')
      type($<HTMLInputElement>('#add-times'), '3')
      addHabit('Swim')

      openNewHabit()
      pick($('#add-schedule'), 'A weekly amount')
      expect($('#add-kind-value').textContent).toBe('An amount')
      expect($('label[for="add-target"]').textContent).toBe('Target')
      type($<HTMLInputElement>('#add-unit'), 'km')
      type($<HTMLInputElement>('#add-target'), '20')
      addHabit('Run')

      openNewHabit()
      pick($('#add-schedule'), 'Monthly')
      pick($('#add-monthly'), 'On one day')
      expect($('label[for="add-month-count"]').textContent).toBe('Day of the month')
      type($<HTMLInputElement>('#add-month-count'), '31')
      addHabit('Pay rent')

      expect(saved().map(({ name, schedule }) => [name, schedule])).toEqual([
        ['Pay rent', { kind: 'month_day', day: 31 }],
        ['Run', { kind: 'amount_week' }],
        ['Swim', { kind: 'times_week', times: 3 }],
      ])
    })

    it('keeps the dialog open when a schedule count is out of range', () => {
      renderApp()
      openNewHabit()
      pick($('#add-schedule'), 'Every few days')
      type($<HTMLInputElement>('#add-every'), '1')
      addHabit('Water plants')

      expect(saved()).toEqual([])
      expect($('#add-every-error').textContent).toBe('Use a whole number from 2 to 365.')
      expect($('#add-every').getAttribute('aria-invalid')).toBe('true')
    })

    it('keeps the dialog open to show a settings error', () => {
      renderApp()
      openNewHabit()
      pick($('#add-kind'), 'An amount')
      addHabit('Read')

      expect(saved()).toEqual([])
      expect($<HTMLInputElement>('#add-habit').value).toBe('Read')
      expect($('#add-unit-error').textContent).toBe('Name the unit, like pages or minutes.')
    })
  })

  describe('checking in', () => {
    it('moves a habit to Done and back, keeping focus on its checkbox', () => {
      renderApp()
      addHabit('Stretch')
      click(checkbox('Stretch'))

      expect(section('section-due')).toEqual([])
      expect(section('section-done')).toEqual(['Stretch'])
      expect(checkbox('Stretch').checked).toBe(true)
      expect(document.activeElement).toBe(checkbox('Stretch'))
      expect(saved()[0].log).toEqual({ [TODAY]: 1 })
      expect(figure()).toBe('1/1 daily habits done')

      click(checkbox('Stretch'))
      expect(section('section-due')).toEqual(['Stretch'])
      expect(saved()[0].log).toEqual({})
    })

    it('lists habits that are not due today apart, and counts a bonus check-in as done', () => {
      store([{ name: 'Weekend run', days: [0, 6] }, { name: 'Daily' }])
      renderApp()
      expect(section('section-not-due')).toEqual(['Weekend run'])
      expect(figure()).toBe('0/1 daily habits done')

      click(checkbox('Weekend run'))
      expect(section('section-done')).toEqual(['Weekend run'])
      expect(figure()).toBe('0/1 daily habits done')
    })

    describe('amount habits', () => {
      // The box is a button that opens the amount's field; its name states the habit and today's amount.
      const box = () => $<HTMLButtonElement>('#habit-h0-control')
      const drawn = () => box().closest('.ui-checkbox')!.classList
      const field = () => document.querySelector<HTMLInputElement>('.amount-pop input')
      const press = (key: string) => act(() => { field()!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })) })
      const setAmount = (amount: string) => {
        click(box())
        type(field()!, amount)
        submit($<HTMLFormElement>('.amount-pop'))
      }

      it('has only the steppers and no log dialog: the box opens a labelled field pre-filled with today\'s amount', () => {
        store([{ name: 'Read', unit: 'pages', target: 20, log: { [TODAY]: 12 } }])
        renderApp()
        expect(document.querySelectorAll('.habit button:not(.habit__name, .ui-checkbox__input, .habit__step)')).toHaveLength(0)
        expect(document.querySelector('.habit input:not([type="checkbox"])')).toBeNull()
        expect(box().getAttribute('aria-haspopup')).toBe('dialog')
        expect(box().getAttribute('aria-expanded')).toBe('false')
        expect(box().getAttribute('aria-label')).toBe('Log pages for “Read”, 12 / 20 pages today, below target')
        expect($('.habit__amount').textContent).toBe('12 / 20 pages')

        click(box())
        expect(box().getAttribute('aria-expanded')).toBe('true')
        expect($('.amount-pop').getAttribute('aria-label')).toBe('Read')
        expect(field()!.labels![0]!.textContent).toBe('pages today')
        expect(field()!.value).toBe('12')
        expect(document.activeElement).toBe(field())
      })

      it('sets today\'s amount with Enter, shows part and met states, and clears it when emptied', () => {
        store([{ name: 'Read', unit: 'pages', target: 20 }])
        renderApp()
        expect(drawn().contains('ui-checkbox--partial')).toBe(false)
        expect(box().getAttribute('aria-label')).toBe('Log pages for “Read”, nothing logged today')

        setAmount('12')
        expect(field()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 12 })
        expect(section('section-due')).toEqual(['Read'])
        expect(drawn().contains('ui-checkbox--partial')).toBe(true)
        expect($<HTMLElement>('.habit .ui-checkbox__fill').style.getPropertyValue('--checkbox-progress')).toBe('0.6')
        expect(document.activeElement).toBe(box())

        setAmount('20')
        expect(saved()[0].log).toEqual({ [TODAY]: 20 })
        expect(section('section-done')).toEqual(['Read'])
        expect(drawn().contains('ui-checkbox--checked')).toBe(true)
        expect(drawn().contains('ui-checkbox--partial')).toBe(false)
        expect(box().getAttribute('aria-label')).toBe('Log pages for “Read”, 20 / 20 pages today, target met')
        expect(document.activeElement).toBe(box())

        setAmount('')
        expect(saved()[0].log).toEqual({})
        expect(section('section-due')).toEqual(['Read'])
        expect(drawn().contains('ui-checkbox--checked')).toBe(false)
        expect(document.activeElement).toBe(box())

        setAmount('3')
        setAmount('0')
        expect(saved()[0].log).toEqual({})
      })

      it('sets rather than adds, with a point or a comma', () => {
        store([{ name: 'Run', unit: 'km', target: null, log: { [TODAY]: 3 } }])
        renderApp()
        setAmount('2,5')
        expect(saved()[0].log).toEqual({ [TODAY]: 2.5 })
        setAmount('0.25')
        expect(saved()[0].log).toEqual({ [TODAY]: 0.25 })
        expect(box().getAttribute('aria-label')).toBe('Log km for “Run”, 0.25 km today, logged')
      })

      it('steps today\'s amount by one, stops at zero, and keeps focus on the stepper', () => {
        store([{ name: 'Run', unit: 'km', target: 5, log: { [TODAY]: 0.5 } }])
        renderApp()
        const more = () => $<HTMLButtonElement>('#habit-h0-step-more')
        const less = () => $<HTMLButtonElement>('#habit-h0-step-less')
        click(more())
        expect(saved()[0].log).toEqual({ [TODAY]: 1.5 })
        expect(document.activeElement).toBe(more())
        click(less())
        click(less())
        expect(saved()[0].log).toEqual({})
        expect(less().disabled).toBe(true)
        expect(document.activeElement).toBe(more())
      })

      it('keeps the saved amount on Escape, on leaving the field and on a second tap of the box', () => {
        store([{ name: 'Read', unit: 'pages', target: 20, log: { [TODAY]: 5 } }])
        renderApp()
        click(box())
        type(field()!, '9')
        press('Escape')
        expect(field()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 5 })
        expect(document.activeElement).toBe(box())

        click(box())
        type(field()!, '9')
        act(() => $<HTMLButtonElement>('#habit-h0-stats').focus())
        expect(field()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 5 })

        click(box())
        click(box())
        expect(field()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 5 })

        // Focus moving within the field, onto the sheet itself, keeps it open.
        click(box())
        act(() => $<HTMLFormElement>('.amount-pop').focus())
        expect(field()).not.toBeNull()
      })

      it.each(['-3', '1.234', '1,234.5', '1e3', '0x10', '1000000', 'abc'])('refuses %j inline and keeps the field open', (amount) => {
        store([{ name: 'Read', unit: 'pages', target: null, log: { [TODAY]: 2 } }])
        renderApp()
        setAmount(amount)

        expect(saved()[0].log).toEqual({ [TODAY]: 2 })
        expect(field()!.getAttribute('aria-invalid')).toBe('true')
        const error = document.getElementById(field()!.getAttribute('aria-describedby')!)!
        expect(error.textContent).toBe('Use a number from 0.01 to 999,999.')
      })

      it('does not open the habit page from a click inside the field', () => {
        store([{ name: 'Read', unit: 'pages', target: 20 }])
        renderApp()
        click(box())
        click($('.amount-pop'))
        expect(document.querySelector('.amount-pop')).not.toBeNull()
        expect(section('section-due')).toEqual(['Read'])
      })
    })

    it('shows the current streak as a figure, 0 before it starts, named in words, with a note at a milestone', () => {
      store([{ name: 'Stretch', log: { '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1 } }, { name: 'New' }])
      renderApp()
      const streak = (name: string) => habitRow(name).querySelector('.habit__streak')!
      expect(streak('Stretch').querySelector('[aria-hidden="true"]')!.textContent).toBe('3d')
      expect(streak('Stretch').querySelector('.visually-hidden')!.textContent).toBe('3 day streak · milestone')
      expect(streak('New').querySelector('[aria-hidden="true"]')!.textContent).toBe('0d')
      expect(streak('New').querySelector('.visually-hidden')!.textContent).toBe('0 day streak')
      click(checkbox('Stretch'))
      expect(streak('Stretch').querySelector('.visually-hidden')!.textContent).toBe('4 day streak')
    })

    it('groups rows as To do, Done and Not due today, and says when everything due is done', () => {
      store([{ name: 'Stretch' }, { name: 'Weekend run', days: [0, 6] }])
      renderApp()
      const titles = () => [...document.querySelectorAll('.habit-group__title')].map((title) => title.textContent)
      expect(titles()).toEqual(['To do', 'Not due today'])
      expect(document.querySelector('.all-done')).toBeNull()

      click(checkbox('Stretch'))
      expect(titles()).toEqual(['Done', 'Not due today'])
      expect($('.all-done').textContent).toBe('Everything due today is done.')
    })

    describe('note prompt', () => {
      const dialog = () => document.querySelector('dialog')
      const noteInput = () => $<HTMLInputElement>('#note-text')

      it('asks for a note when a yes/no habit is checked in, saves it and returns focus to the check', () => {
        store([{ name: 'Read', askNote: true }])
        renderApp()
        click(checkbox('Read'))
        expect(document.getElementById(dialog()!.getAttribute('aria-labelledby')!)!.textContent).toBe('Note for “Read”')
        expect(document.activeElement).toBe(noteInput())
        expect(noteInput().getAttribute('aria-describedby')).toBe('note-text-hint')
        expect($('#note-text-hint').textContent).toBe('Up to 280 characters, on one line.')

        type(noteInput(), '  Two   chapters ')
        submit($<HTMLFormElement>('dialog form'))
        expect(dialog()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 1 })
        expect(saved()[0].notes).toEqual({ [TODAY]: 'Two chapters' })
        expect(document.activeElement).toBe(checkbox('Read'))

        // Clearing the check-in keeps the note and does not ask.
        click(checkbox('Read'))
        expect(dialog()).toBeNull()
        expect(saved()[0].log).toEqual({})
        expect(saved()[0].notes).toEqual({ [TODAY]: 'Two chapters' })
      })

      it('starts with the day’s note; Skip keeps it and an empty Save clears it', () => {
        store([{ name: 'Read', askNote: true, notes: { [TODAY]: 'Before' } }])
        renderApp()
        click(checkbox('Read'))
        expect(noteInput().value).toBe('Before')
        type(noteInput(), 'Changed')
        click(buttonNamed('Skip'))
        expect(dialog()).toBeNull()
        expect(saved()[0].notes).toEqual({ [TODAY]: 'Before' })
        expect(document.activeElement).toBe(checkbox('Read'))

        click(checkbox('Read'))
        click(checkbox('Read'))
        type(noteInput(), ' ')
        submit($<HTMLFormElement>('dialog form'))
        expect(saved()[0].notes).toBeUndefined()
      })

      it('refuses a note over 280 characters and says why', () => {
        store([{ name: 'Read', askNote: true }])
        renderApp()
        click(checkbox('Read'))
        type(noteInput(), 'a'.repeat(281))
        submit($<HTMLFormElement>('dialog form'))
        expect(dialog()).not.toBeNull()
        expect(noteInput().getAttribute('aria-invalid')).toBe('true')
        expect(noteInput().getAttribute('aria-describedby')).toBe('note-text-hint note-text-error')
        expect($('#note-text-error').textContent).toBe('Keep the note to 280 characters.')
        expect(saved()[0].notes).toBeUndefined()

        type(noteInput(), 'a'.repeat(280))
        expect(document.querySelector('#note-text-error')).toBeNull()
        submit($<HTMLFormElement>('dialog form'))
        expect(saved()[0].notes).toEqual({ [TODAY]: 'a'.repeat(280) })
      })

      it('does not ask for habits without Ask for a note', () => {
        store([{ name: 'Read' }])
        renderApp()
        click(checkbox('Read'))
        expect(dialog()).toBeNull()
        expect(document.activeElement).toBe(checkbox('Read'))
      })

      it('asks when an amount habit gets its first amount of the day, not when topped up', () => {
        store([{ name: 'Run', unit: 'km', target: 5, askNote: true }])
        renderApp()
        const setAmount = (amount: string) => {
          click($('#habit-h0-control'))
          type($<HTMLInputElement>('.amount-pop input'), amount)
          submit($<HTMLFormElement>('.amount-pop'))
        }
        setAmount('2')
        expect(document.getElementById(dialog()!.getAttribute('aria-labelledby')!)!.textContent).toBe('Note for “Run”')
        expect(document.activeElement).toBe(noteInput())
        type(noteInput(), 'Easy pace')
        submit($<HTMLFormElement>('dialog form'))
        expect(saved()[0].notes).toEqual({ [TODAY]: 'Easy pace' })
        expect(document.activeElement).toBe($('#habit-h0-control'))

        setAmount('5')
        expect(dialog()).toBeNull()
        expect(saved()[0].log).toEqual({ [TODAY]: 5 })

        // Clearing the day does not ask; a new first amount does, with the note kept.
        setAmount('')
        expect(saved()[0].log).toEqual({})
        expect(dialog()).toBeNull()
        setAmount('5')
        expect(saved()[0].log).toEqual({ [TODAY]: 5 })
        expect(noteInput().value).toBe('Easy pace')
      })
    })
  })

  describe('opening a habit from its row', () => {
    const page = () => document.querySelector('#habit-detail-title')?.textContent ?? null

    it('keeps no Edit, Delete or More buttons on the rows', () => {
      store([{ name: 'Read' }, { name: 'Run', unit: 'km', target: 5 }])
      renderApp()
      expect([...document.querySelectorAll('.habit button')].map((button) => button.id)).toEqual(['habit-h0-stats', 'habit-h1-control', 'habit-h1-stats', 'habit-h1-step-less', 'habit-h1-step-more'])
    })

    it.each(['.habit', '.habit__name', '.habit__meta', '.habit__amount', '.habit__streak', '.habit__period'])('opens the page from a click on %s', (target) => {
      store([{ name: 'Run', unit: 'km', target: 20, schedule: { kind: 'amount_week' } }])
      renderApp()
      click($(target))
      expect(page()).toBe('Run')
      expect(document.activeElement).toBe($('#habit-detail-title'))
    })

    it.each(['.habit__check', '#habit-h0-control', '#habit-h0-timer'])('stays on Today for a click on %s', (target) => {
      store([{ name: 'Run', unit: 'min', target: 30, showTimer: true, log: { [TODAY]: 1 } }])
      renderApp()
      click($(target))
      expect(page()).toBeNull()
    })
  })

  describe('deleting', () => {
    it('removes a habit, moves focus to the next row and undoes the delete in place', () => {
      renderApp()
      addHabit('C')
      addHabit('B')
      addHabit('A')
      deleteHabit('B')

      expect(document.querySelector('.detail')).toBeNull()
      expect(habitNames()).toEqual(['A', 'C'])
      expect(document.activeElement).toBe(checkbox('C'))
      expect($('.toasts').textContent).toContain('Deleted “B” and its history.')

      click(buttonNamed('Undo'))
      expect(habitNames()).toEqual(['A', 'B', 'C'])
      expect(saved().map((habit) => habit.name)).toEqual(['A', 'B', 'C'])
      expect(document.activeElement).toBe(checkbox('B'))
      expect($('.toasts').textContent).toBe('')
    })

    it('moves focus to the New habit button when the last habit goes', () => {
      renderApp()
      addHabit('Only')
      deleteHabit('Only')
      expect(document.activeElement).toBe($('#new-habit'))
      expect($('#empty-title')).toBeTruthy()
    })

    it('returns to Today from a page opened in another view', () => {
      store([{ name: 'Run' }, { name: 'Read' }])
      renderApp()
      click(buttonNamed('Week'))
      click($('#habit-h0-stats'))
      click(buttonNamed('Delete'))

      expect($('.ui-view-tab[aria-current="true"]').textContent).toBe('Today')
      expect(habitNames()).toEqual(['Read'])
      expect(document.activeElement).toBe(checkbox('Read'))
      click(buttonNamed('Undo'))
      expect(habitNames()).toEqual(['Run', 'Read'])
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
    editHabit('Read')

    expect(dialog()?.open).toBe(true)
    expect(document.activeElement).toBe($('#edit-name'))
    expect($<HTMLInputElement>('#edit-name').value).toBe('Read')
    type($<HTMLInputElement>('#edit-name'), 'Read fiction')
    type($<HTMLInputElement>('#edit-category'), 'Learning')
    pick($('#edit-schedule'), 'On chosen days')
    click($('.days__day[aria-label="Monday"]'))
    submit($<HTMLFormElement>('.dialog__body'))

    expect(dialog()).toBeNull()
    expect(saved()[0]).toMatchObject({ name: 'Read fiction', category: 'Learning', days: [1], log: { [TODAY]: 1 } })
    expect(document.activeElement).toBe($('#habit-detail-edit'))
  })

  it('adds and edits tags, shows them in the row and refuses a broken one under the field', () => {
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-tags'), '#Morning, focus')
    addHabit('Meditate')
    expect(saved()[0].tags).toEqual(['morning', 'focus'])
    expect(habitRow('Meditate').querySelector('.habit__meta')?.textContent).toContain('#morning #focus')

    editHabit('Meditate')
    expect($<HTMLInputElement>('#edit-tags').value).toBe('morning, focus')
    type($<HTMLInputElement>('#edit-tags'), 'c#')
    submit($<HTMLFormElement>('.dialog__body'))
    expect($('#edit-tags-error').textContent).toBe('Use letters, digits, - or _ in a tag.')
    expect($('#edit-tags').getAttribute('aria-invalid')).toBe('true')
    type($<HTMLInputElement>('#edit-tags'), '')
    submit($<HTMLFormElement>('.dialog__body'))
    expect(dialog()).toBeNull()
    expect(saved()[0]).not.toHaveProperty('tags')
  })

  it('refuses an empty name and keeps the dialog open', () => {
    store([{ name: 'Read' }])
    renderApp()
    editHabit('Read')
    type($<HTMLInputElement>('#edit-name'), ' ')
    submit($<HTMLFormElement>('.dialog__body'))

    expect(dialog()?.open).toBe(true)
    expect($('#edit-name-error').textContent).toBe('Name the habit first.')
    expect(saved()[0].name).toBe('Read')
  })

  it('discards changes on Cancel and when the dialog closes with Esc', () => {
    store([{ name: 'Read' }])
    renderApp()
    editHabit('Read')
    type($<HTMLInputElement>('#edit-name'), 'Changed')
    click(buttonNamed('Cancel'))
    expect(dialog()).toBeNull()
    expect(document.activeElement).toBe($('#habit-detail-edit'))

    editHabit('Read')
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
    type($<HTMLInputElement>('#search'), 'mind')
    expect(habitNames()).toEqual(['Meditate', 'Journal'])

    type($<HTMLInputElement>('#search'), 'swim')
    expect($('#empty-title').textContent).toBe('No habits match.')
    click(buttonNamed('Clear filters'))
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])
  })

  it('filters by category and sorts', () => {
    seed()
    renderApp()
    click(categoryRow('Fitness'))
    expect(habitNames()).toEqual(['Run'])
    click(categoryRow('All habits'))

    pick($('#sort'), 'Name')
    expect(habitNames()).toEqual(['Journal', 'Meditate', 'Run'])
    pick($('#sort'), 'Longest streak')
    expect(habitNames()).toEqual(['Meditate', 'Run', 'Journal'])
  })

  it('drops a category filter once its last habit is gone', () => {
    seed()
    renderApp()
    click(categoryRow('Fitness'))
    deleteHabit('Run')
    expect(habitNames()).toEqual(['Meditate', 'Journal'])
    expect(document.activeElement).toBe($('#new-habit'))
  })

  it('offers Today, Week, Month, Year and Stats, opens on Today and shows no best-streak label on rows', () => {
    seed()
    renderApp()

    expect([...document.querySelectorAll('.ui-view-tab')].map((tab) => tab.textContent)).toEqual(['Today', 'Week', 'Month', 'Year', 'Stats'])
    expect($('.ui-view-tab[aria-current="true"]').textContent).toBe('Today')
    const rows = [...document.querySelectorAll('.habit')].map((line) => line.textContent)
    expect(rows.some((line) => line?.includes('2 day streak'))).toBe(true)
    expect(rows.some((line) => line?.includes('Best'))).toBe(false)
  })

  it('focuses the New habit button when the very last habit goes, and the row after an undo from Week', () => {
    store([{ name: 'Only' }])
    renderApp()
    deleteHabit('Only')
    expect(document.activeElement).toBe($('#new-habit'))
    click(buttonNamed('Week'))
    click(buttonNamed('Undo'))
    expect(document.activeElement).toBe($('#habit-h0-stats'))
  })

  it('keeps focus on the current tab after an undo from Stats', () => {
    store([{ name: 'Only' }])
    renderApp()
    deleteHabit('Only')
    click(buttonNamed('Stats'))
    click(buttonNamed('Undo'))
    expect(document.activeElement).toBe(buttonNamed('Stats'))
  })

  it('keeps the search across views and focuses the New habit button when the last match goes', () => {
    seed()
    renderApp()
    type($<HTMLInputElement>('#search'), 'run')
    click(buttonNamed('Week'))
    click(buttonNamed('Today'))
    expect(habitNames()).toEqual(['Run'])
    deleteHabit('Run')
    expect(document.activeElement).toBe($('#new-habit'))
  })
})

describe('desk sidebar', () => {
  function seed() {
    store([
      { name: 'Run', category: 'Fitness', createdAt: '2022-08-03T08:00:00.000Z' },
      { name: 'Meditate', category: 'Mindfulness', createdAt: '2022-08-02T08:00:00.000Z' },
      { name: 'Journal', category: 'Mindfulness', createdAt: '2022-08-01T08:00:00.000Z' },
    ])
  }
  const side = () => $('aside.ui-desk__side')

  it('keeps the same sidebar, its scroll and its filters across tabs, and the category applies on every tab', () => {
    seed()
    renderApp()
    const sidebar = side()
    sidebar.scrollTop = 120
    click(categoryRow('Mindfulness'))
    pick($('#sort'), 'Name')
    expect(habitNames()).toEqual(['Journal', 'Meditate'])

    click(buttonNamed('Week'))
    expect(side()).toBe(sidebar)
    expect(sidebar.scrollTop).toBe(120)
    expect(categoryRow('Mindfulness').getAttribute('aria-pressed')).toBe('true')
    expect([...document.querySelectorAll('.week__name')].map((name) => name.firstChild?.textContent)).toEqual(['Journal', 'Meditate'])

    click(buttonNamed('Stats'))
    expect(side()).toBe(sidebar)
    expect([...document.querySelectorAll('.categories__row')].map((row) => row.querySelector('.categories__name')?.textContent)).toEqual(['Mindfulness'])

    click(buttonNamed('Today'))
    expect($('#sort').textContent).toBe('Name')
    expect(habitNames()).toEqual(['Journal', 'Meditate'])
  })

  it('goes header, sidebar, then rows in Tab order, with no tab row in the pane', () => {
    seed()
    renderApp()
    const order = [...document.querySelectorAll('header, aside.ui-desk__side, .habit')]
    expect(order.map((element) => element.className.split(' ')[0])).toEqual(['ui-app-header', 'ui-desk__side', 'habit', 'habit', 'habit'])
    expect($('main').querySelector('nav, .ui-view-tab')).toBeNull()
  })

  it('puts the views, the view menu, New habit, Find and Search in the header, in that order', () => {
    seed()
    renderApp()
    const header = $('header')
    expect(header.querySelector('nav')?.getAttribute('aria-label')).toBe('Views')
    const controls = [...header.querySelectorAll<HTMLElement>('.ui-view-tab, .ui-view-menu__button, #new-habit, #find-button, .ui-search-trigger')]
    expect(controls.map((control) => control.id || control.className.split(' ').at(-1))).toEqual(
      ['ui-view-tab', 'ui-view-tab', 'ui-view-tab', 'ui-view-tab', 'ui-view-tab', 'ui-view-menu__button', 'new-habit', 'find-button', 'ui-search-trigger'])
    expect(header.className).toContain('ui-app-header--menu')
  })

  it('switches views from the phone view menu, with a hint for each, and gives focus back to it', () => {
    seed()
    renderApp()
    const menuButton = $<HTMLButtonElement>('.ui-view-menu__button')
    expect(menuButton.textContent).toBe('Today, Views')
    click(menuButton)
    const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
    expect(items.map((item) => item.querySelector('.ui-view-menu__hint')?.textContent)).toEqual(
      ['Tick off today', 'Edit the last 7 days', 'The month as a calendar', 'A year of squares', 'Streaks and totals'])
    click(items[1]!)
    expect($('.ui-view-tab[aria-current="true"]').textContent).toBe('Week')
    expect($('.ui-view-menu__button').textContent).toBe('Week, Views')
    expect(document.activeElement).toBe($('.ui-view-menu__button'))
  })

  it('exposes the complementary and search landmarks only, grouping its sections', () => {
    seed()
    renderApp()
    const landmarks = [...side().querySelectorAll('section, [role="region"], nav, [role="search"], aside')]
    expect(landmarks.map((el) => el.getAttribute('role'))).toEqual(['search'])
    expect(side().getAttribute('aria-label')).toBe('Overview and filters')
    const groups = [...side().querySelectorAll('[role="group"]')].map((group) => group.getAttribute('aria-labelledby'))
    expect(groups).toEqual(['side-streaks', 'side-weeks', 'side-categories', 'side-find'])
  })

  it('marks the current header tab and names the filters under the title', () => {
    seed()
    renderApp()
    expect($('header .ui-view-tab[aria-current="true"]').textContent).toBe('Today')
    expect($('.title-note').textContent).toBe('All habits')
    click(categoryRow('Mindfulness'))
    type($<HTMLInputElement>('#search'), 'med')
    expect($('.title-note').textContent).toBe('Showing Mindfulness and “med”')
    expect(document.querySelector('.ui-filter-chip')).toBeNull()
  })

  it('offers the search and the filters in a sheet from the Find button, counting the active ones', () => {
    seed()
    renderApp()
    const find = $<HTMLButtonElement>('#find-button')
    expect(find.closest('header')).not.toBeNull()
    expect(find.nextElementSibling?.classList).toContain('ui-search-trigger')
    expect(find.textContent).toBe('Find')
    click(find)
    const sheet = $<HTMLDialogElement>('dialog[aria-labelledby="find-sheet-title"]')
    expect(sheet.open).toBe(true)
    // Not the search field: it would raise the phone keyboard over the sheet.
    expect(document.activeElement).toBe(sheet.querySelector('.category-list__row[aria-pressed="true"]'))
    expect(document.activeElement?.textContent).toMatch(/^All habits/)
    // Search comes first in the sheet, then the filters, then Sort.
    expect([...sheet.querySelectorAll('[role="search"], h3')].map((part) => part.getAttribute('aria-label') ?? part.textContent)).toEqual(['Find habits', 'Categories', 'Sort'])

    click([...sheet.querySelectorAll<HTMLButtonElement>('.category-list__row')].find((row) => row.textContent?.startsWith('Mindfulness'))!)
    type($<HTMLInputElement>('#sheet-search'), 'med')
    expect(habitNames()).toEqual(['Meditate'])
    // The sidebar shows the same filters, set from the sheet.
    expect($<HTMLInputElement>('#search').value).toBe('med')
    expect(find.textContent).toBe('Find, 2 active')

    click(buttonNamed('Clear all'))
    expect(sheet.open).toBe(true)
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])
    expect(find.textContent).toBe('Find')

    type($<HTMLInputElement>('#sheet-search'), 'run')
    click(buttonNamed('Done'))
    click(buttonNamed('Week'))
    expect(find.textContent).toBe('Find, 1 active')
    click(find)
    expect($<HTMLInputElement>('#sheet-search').value).toBe('run')
    click(buttonNamed('Done'))
    expect(document.querySelector('dialog[aria-labelledby="find-sheet-title"]')).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
  })

  it('starts the sheet on the pressed category, not the search field', () => {
    seed()
    renderApp()
    click(categoryRow('Mindfulness'))
    click($('#find-button'))
    const sheet = $<HTMLDialogElement>('dialog[aria-labelledby="find-sheet-title"]')
    expect(document.activeElement).toBe(sheet.querySelector('.category-list__row[aria-pressed="true"]'))
    expect(document.activeElement?.textContent).toMatch(/^Mindfulness/)
  })

  it('starts the sheet on the first tag with one category, and on Sort with neither', () => {
    store([{ name: 'Run', tags: ['morning'] }, { name: 'Read' }])
    renderApp()
    click($('#find-button'))
    expect(document.activeElement?.textContent).toMatch(/^#morning/)
    unmount()
    store([{ name: 'Run' }, { name: 'Read' }])
    renderApp()
    click($('#find-button'))
    expect(document.activeElement).toBe($('#sheet-sort'))
  })

  it('returns focus to the Find button on Esc and on the backdrop', () => {
    seed()
    renderApp()
    const sheetSelector = 'dialog[aria-labelledby="find-sheet-title"]'
    click($('#find-button'))
    act(() => $(sheetSelector).dispatchEvent(new Event('close')))
    expect(document.querySelector(sheetSelector)).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
    click($('#find-button'))
    click($(sheetSelector))
    expect(document.querySelector(sheetSelector)).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
  })

  it('closes on Escape in the search field, keeping its text', () => {
    seed()
    renderApp()
    click($('#find-button'))
    type($<HTMLInputElement>('#sheet-search'), 'med')
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    act(() => $('#sheet-search').dispatchEvent(escape))
    // Left alone, the browser would erase the field on this key.
    expect(escape.defaultPrevented).toBe(true)
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe($('#find-button'))
    expect($('#find-button').textContent).toBe('Find, 1 active')
  })

  it('leaves out the Find button with no habits', () => {
    renderApp()
    expect(document.querySelector('#find-button')).toBeNull()
  })

  it('shows a category row per category, with counts, only with two or more', () => {
    seed()
    renderApp()
    expect([...document.querySelectorAll('.category-list__row')].map((row) => row.textContent)).toEqual(['All habits, 3', 'Fitness, 1', 'Mindfulness, 2'])
    deleteHabit('Run')
    expect(document.querySelector('.category-list')).toBeNull()
  })
})

describe('tag filters', () => {
  function seed() {
    store([
      { name: 'Run', category: 'Fitness', tags: ['morning', 'outdoors'], createdAt: '2022-08-03T08:00:00.000Z' },
      { name: 'Meditate', category: 'Mind', tags: ['morning'], createdAt: '2022-08-02T08:00:00.000Z' },
      { name: 'Journal', category: 'Mind', tags: ['evening'], createdAt: '2022-08-01T08:00:00.000Z' },
    ])
  }
  const sideChips = () => [...document.querySelectorAll<HTMLButtonElement>('aside .tag-list .ui-chip')]
  const chip = (name: string, scope: ParentNode = document) => [...scope.querySelectorAll<HTMLButtonElement>('.tag-list .ui-chip')].find((c) => c.textContent?.startsWith(`#${name},`))!

  it('lists each tag with its count, and hides the section when no habit has a tag', () => {
    seed()
    renderApp()
    expect(sideChips().map((c) => c.textContent)).toEqual(['#evening, 1', '#morning, 2', '#outdoors, 1'])
    unmount()
    store([{ name: 'Read' }])
    renderApp()
    expect(document.querySelector('#side-tags, .tag-list')).toBeNull()
  })

  it('combines the tag with the category in every tab, names both under the title and clears them from the sheet', () => {
    seed()
    renderApp()
    click(chip('morning'))
    expect(chip('morning').getAttribute('aria-pressed')).toBe('true')
    expect(habitNames()).toEqual(['Run', 'Meditate'])
    click(categoryRow('Mind'))
    expect(habitNames()).toEqual(['Meditate'])
    expect($('.title-note').textContent).toBe('Showing Mind and #morning')
    expect($('#find-button').textContent).toBe('Find, 2 active')

    click(buttonNamed('Week'))
    expect([...document.querySelectorAll('.week__name')].map((name) => name.firstChild?.textContent)).toEqual(['Meditate'])
    click(buttonNamed('Today'))

    click($('#find-button'))
    click(buttonNamed('Clear all'))
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])
    expect(chip('morning').getAttribute('aria-pressed')).toBe('false')
  })

  it('clears the tag when its chip is pressed again, and drops it once no habit carries it', () => {
    seed()
    renderApp()
    click(chip('evening'))
    expect(habitNames()).toEqual(['Journal'])
    click(chip('evening'))
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])

    click(chip('evening'))
    deleteHabit('Journal')
    expect(chip('evening')).toBeUndefined()
    expect($('.title-note').textContent).toBe('All habits')
    expect(habitNames()).toEqual(['Run', 'Meditate'])
  })

  it('offers the tags in the Find sheet, set alike in the sidebar', () => {
    seed()
    renderApp()
    click($('#find-button'))
    const sheet = $<HTMLDialogElement>('dialog[aria-labelledby="find-sheet-title"]')
    click(chip('outdoors', sheet))
    expect(habitNames()).toEqual(['Run'])
    expect(chip('outdoors').getAttribute('aria-pressed')).toBe('true')
    click(buttonNamed('Clear all'))
    expect(habitNames()).toEqual(['Run', 'Meditate', 'Journal'])
  })
})

describe('Today on Desk', () => {
  const streakRows = () => [...document.querySelectorAll('.side-streaks__row')].map((row) => row.textContent)

  it('shows a figure, the longest streaks and the last 15 weeks that agree with the rows', () => {
    // Monday 15 August; every habit started on 1 August.
    store([
      { name: 'Read', log: { '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1, [TODAY]: 1 } },
      { name: 'Walk', log: { '2022-08-14': 1 } },
      { name: 'Gym', days: [3] },
      { name: 'Water', unit: 'glasses', target: 8, log: { [TODAY]: 3 } },
    ])
    renderApp()

    expect($('.ui-title-row__title').textContent).toBe('Monday 15 August')
    expect($('.title-note').textContent).toBe('All habits')
    expect(section('section-done')).toEqual(['Read'])
    expect(section('section-due')).toEqual(['Walk', 'Water'])
    expect(section('section-not-due')).toEqual(['Gym'])
    // Due today: Read, Walk and Water; done: Read; under way: Water.
    expect($('.ui-overview__label').textContent).toBe('Today, Monday 15 August')
    expect(figure()).toBe('1/3 daily habits done, 1 under way')
    expect($<HTMLElement>('.ui-overview__meter > span').style.width).toMatch(/^33\.33/)
    expect(streakRows()).toEqual(['Read4 days', 'Walk1 day'])
    const heat = $('#side-weeks').closest('[role="group"]')!
    expect(heat.querySelectorAll('.heatmap__grid .heatmap__cell')).toHaveLength(105)
    expect(heat.querySelector('.heatmap__cell--today')).toBeTruthy()
    expect(heat.querySelector('table caption')!.textContent).toBe('Due habits done each week')
    expect(heat.querySelectorAll('tbody tr')).toHaveLength(15)

    click(checkbox('Walk'))
    expect(figure()).toBe('2/3 daily habits done, 1 under way')
    expect(section('section-done')).toEqual(['Read', 'Walk'])
  })

  it('reads 0 due today without a meter when nothing is due, and keeps the sidebar outside Today', () => {
    store([{ name: 'Gym', days: [3] }])
    renderApp()
    expect(figure()).toBe('0 due today')
    expect(document.querySelector('.ui-overview__meter')).toBeNull()
    expect($('.side-note').textContent).toBe('No streaks yet.')
    click(buttonNamed('Week'))
    expect(document.querySelector('.ui-desk__side')).toBeTruthy()
    expect($('.ui-title-row__title').textContent).toBe('15\u2009–\u200921 Aug 2022')
  })

  it("hand-writes a weekly or monthly goal's progress beside the row, a count stopping at its goal", () => {
    store([
      { name: 'Gym', schedule: { kind: 'times_week', times: 3 }, log: { [TODAY]: 1 } },
      { name: 'Call', schedule: { kind: 'times_month', times: 2 }, log: { '2022-08-01': 1, '2022-08-05': 1, '2022-08-10': 1 } },
      { name: 'Yoga', schedule: { kind: 'amount_week' }, unit: 'min', target: 150, log: { [TODAY]: 160 } },
      { name: 'Read' },
    ])
    renderApp()
    const period = (name: string) => habitRow(name).querySelector('.habit__period')?.textContent
    expect(period('Gym')).toBe('1 of 3 this week')
    expect(period('Call')).toBe('2 of 2 this month')
    expect(period('Yoga')).toBe('160 of 150 this week')
    expect(period('Read')).toBeUndefined()
    expect(habitRow('Gym').querySelector('.habit__meta')!.textContent).not.toContain('this week')
  })

  describe('amounts on the row', () => {
    it('shows a logged amount of 1,000 and above shortened on the row, in full in the box name and the field', () => {
      store([{ name: 'Steps', unit: 'steps', target: 20000, log: { [TODAY]: 15000 } }])
      renderApp()
      expect(habitRow('Steps').querySelector('.habit__figure')!.textContent).toBe('15k / 20k')
      expect($('#habit-h0-control').getAttribute('aria-label')).toBe('Log steps for “Steps”, 15,000 / 20,000 steps today, below target')
      click($('#habit-h0-control'))
      expect($<HTMLInputElement>('.amount-pop input').value).toBe('15000')
    })

    it('takes the largest amount, 999,999', () => {
      store([{ name: 'Steps', unit: 'steps', target: null }])
      renderApp()
      click($('#habit-h0-control'))
      type($<HTMLInputElement>('.amount-pop input'), '999999')
      submit($<HTMLFormElement>('.amount-pop'))
      expect(saved()[0].log).toEqual({ [TODAY]: 999999 })
      expect(figure()).toBe('1/1 daily habits done')
    })
  })
})

describe('category colours', () => {
  const tone = (element: Element | null | undefined) => element?.getAttribute('data-category-tone')
  const row = (name: string) => [...document.querySelectorAll('.habit')].find((item) => item.querySelector('.habit__name')?.textContent === name)
  const rowMarker = (name: string) => row(name)?.querySelector('.category-marker')
  // The dot leads the meta line, beside the category it stands for.
  const rowCategory = (name: string) => row(name)?.querySelector('.habit__meta > span:not(.category-marker)')?.textContent
  const chipMarker = (category: string) => categoryRow(category).querySelector('.category-marker')
  const statsFill = (category: string) =>
    [...document.querySelectorAll('.categories__row')].find((row) => row.querySelector('.categories__name')?.textContent === category)

  it('marks a category with the same tone in its rows, its sidebar row and its stats bar, beside the name', () => {
    // Fitness and Health both prefer hue 3; Health, the later name, moves to the next free one.
    store([
      { name: 'Run', category: 'Fitness' },
      { name: 'Stretch', category: 'Health' },
      { name: 'Meditate', category: 'Mindfulness' },
      { name: 'Read' },
    ])
    renderApp()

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
    editHabit('Run')
    type($<HTMLInputElement>('#edit-category'), '  mindfulness ')
    submit($<HTMLFormElement>('.dialog__body'))

    expect(tone(rowMarker('Run'))).toBe('5')
    expect(rowCategory('Run')).toBe('mindfulness')
    expect(tone(chipMarker('mindfulness'))).toBe('5')
    expect(categoryRow('Fitness')).toBeUndefined()
    click(buttonNamed('Stats'))
    expect(tone(statsFill('mindfulness'))).toBe('5')
  })
})

describe('week and habit stats', () => {
  const cell = (label: string) => $<HTMLElement>(`.week [aria-label="${label}"]`)
  const key = (input: HTMLElement, name: string) => act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })))
  const leave = (input: HTMLElement) => act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))

  it('lays the week out as a table with a label on every cell', () => {
    store([
      { name: 'Stretch', log: { '2022-08-14': 1 } },
      { name: 'Read', unit: 'pages', target: 20, days: [1, 3], log: { [TODAY]: 12 } },
    ])
    renderApp()
    click(buttonNamed('Week'))

    expect($('h1').textContent).toBe('15\u2009–\u200921 Aug 2022')
    expect([...document.querySelectorAll('.week thead th[scope="col"]')].map((th) => th.textContent)).toEqual(['Habit', 'Mon15', 'Tue16', 'Wed17', 'Thu18', 'Fri19', 'Sat20', 'Sun21', 'Week'])
    expect([...document.querySelectorAll('.week tbody th[scope="row"]')].map((th) => th.textContent)).toEqual(['Stretch, open its pageEvery day', 'Read, open its pageMon, Wed'])
    expect(cell('Stretch, Monday 15 August').getAttribute('aria-pressed')).toBe('false')
    expect(cell('Read, Monday 15 August (pages)')).toHaveProperty('value', '12')
    expect([...document.querySelectorAll('.week-cell--later')].at(-1)!.textContent).toBe('Read, Sunday 21 August (pages) upcoming')
    expect(document.querySelectorAll('.week tbody input, .week tbody button.week-cell').length).toBe(2)
    expect([...document.querySelectorAll('.week tbody .week__total')].map((td) => td.textContent)).toEqual(['0/7days done', '12 pagesgoal 20 a day'])
    expect([...document.querySelectorAll('.week tfoot td')].map((td) => td.textContent)).toEqual(['0/2', '', '', '', '', '', '', '—'])
  })

  it('shows the week’s percentage in the title row, or a dash with nothing due', () => {
    const rate = () => $('.ui-title-row .week-rate').textContent
    store([{ name: 'Steps', unit: 'steps', target: 10000, createdAt: '2022-08-08T09:00:00.000Z', log: { '2022-08-08': 12500, '2022-08-09': 10000 } }])
    renderApp()
    click(buttonNamed('Week'))
    expect(rate()).toBe('—')
    click(buttonNamed('Earlier'))
    expect(rate()).toBe('29% done')
  })

  it('marks amounts and counts of four or more characters as long, except while typing', () => {
    store(Array.from({ length: 10 }, (_, i) => ({ name: `Steps ${i}`, unit: 'steps', target: 10000, createdAt: '2022-08-08T09:00:00.000Z', log: { '2022-08-08': 12500, '2022-08-09': 150, '2022-08-10': 12.5 } })))
    renderApp()
    click(buttonNamed('Week'))
    click(buttonNamed('Earlier'))
    const [monday, tuesday, wednesday] = document.querySelectorAll<HTMLInputElement>('.week tbody input')
    expect([monday.value, monday.dataset.long]).toEqual(['12.5k', 'true'])
    expect([tuesday.value, tuesday.dataset.long]).toEqual(['150', undefined])
    expect([wednesday.value, wednesday.dataset.long]).toEqual(['12.5', 'true'])
    const count = $('.week tfoot td')
    expect([count.textContent, count.dataset.long]).toEqual(['10/10', 'true'])
    act(() => monday.focus())
    expect([monday.value, monday.dataset.long]).toEqual(['12500', undefined])
  })

  it('edits any past week: toggles, types, clears and keeps the amount on a bad entry', () => {
    store([
      { name: 'Stretch', log: { '2022-08-14': 1 } },
      { name: 'Read', unit: 'pages', target: 20, days: [1], log: { '2022-08-09': 4 } },
    ])
    renderApp()
    click(buttonNamed('Week'))
    expect(buttonNamed('Later').disabled).toBe(true)
    click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('8\u2009–\u200914 Aug 2022')

    click(cell('Stretch, Sunday 14 August'))
    click(cell('Stretch, Wednesday 10 August'))
    expect(saved()[0].log).toEqual({ '2022-08-10': 1 })

    const monday = cell('Read, Monday 8 August (pages)') as HTMLInputElement
    type(monday, '12,5')
    key(monday, 'Enter')
    expect(saved()[1].log).toEqual({ '2022-08-08': 12.5, '2022-08-09': 4 })

    const tuesday = cell('Read, Tuesday 9 August (pages) not scheduled') as HTMLInputElement
    type(tuesday, 'abc')
    leave(tuesday)
    expect(tuesday.value).toBe('4')
    expect(tuesday.getAttribute('aria-invalid')).toBe('true')
    expect($('#week-error').textContent).toContain('The saved amount was kept.')
    type(tuesday, '')
    leave(tuesday)
    expect(saved()[1].log).toEqual({ '2022-08-08': 12.5 })
    expect(document.querySelector('#week-error')).toBeNull()

    type(monday, '99')
    key(monday, 'Escape')
    expect(monday.value).toBe('12.5')

    click(buttonNamed('This week'))
    expect($('h1').textContent).toBe('15\u2009–\u200921 Aug 2022')
  })

  it('clears a bad-entry message on Escape and on another week', () => {
    store([{ name: 'Read', unit: 'pages', target: 20, log: { '2022-08-08': 4 } }])
    renderApp()
    click(buttonNamed('Week'))
    click(buttonNamed('Earlier'))
    const monday = () => cell('Read, Monday 8 August (pages)') as HTMLInputElement

    type(monday(), 'abc')
    key(monday(), 'Enter')
    expect($('#week-error')).not.toBeNull()
    type(monday(), 'x')
    key(monday(), 'Escape')
    expect(monday().value).toBe('4')
    expect(monday().getAttribute('aria-invalid')).toBeNull()
    expect(document.querySelector('#week-error')).toBeNull()

    type(monday(), 'abc')
    key(monday(), 'Enter')
    click(buttonNamed('Earlier'))
    expect(document.querySelector('#week-error')).toBeNull()
  })

  it('stops Earlier at the oldest week and hands focus between the arrows at either end', () => {
    store([{ name: 'Stretch' }])
    renderApp()
    click(buttonNamed('Week'))
    for (let i = 0; i < 9; i++) click(buttonNamed('Earlier'))
    expect($('h1').textContent).toBe('13 – 19 Jun 2022')
    expect(buttonNamed('Earlier').disabled).toBe(true)
    expect(document.activeElement).toBe(buttonNamed('Later'))

    click(buttonNamed('This week'))
    expect($('h1').textContent).toBe('15 – 21 Aug 2022')
    expect(document.activeElement).toBe(buttonNamed('Earlier'))

    click(buttonNamed('Earlier'))
    click(buttonNamed('Later'))
    expect(document.activeElement).toBe(buttonNamed('Earlier'))
  })

  it('picks a week from the strip of the last ten', () => {
    store([{ name: 'Stretch', log: { '2022-08-08': 1, '2022-08-09': 1 } }])
    renderApp()
    click(buttonNamed('Week'))
    const chips = [...document.querySelectorAll<HTMLButtonElement>('.week-strip__chip')]
    expect(chips).toHaveLength(10)
    expect(chips.at(-1)!.getAttribute('aria-pressed')).toBe('true')
    expect(chips.at(-2)!.textContent).toBe('Week of 8 Aug29% done')
    click(chips.at(-2)!)
    expect($('h1').textContent).toBe('8\u2009–\u200914 Aug 2022')
    expect(chips.at(-2)!.getAttribute('aria-pressed')).toBe('true')
  })

  it('opens a habit’s page from its row and goes back to it', () => {
    store([{ name: 'Stretch', log: { '2022-08-13': 1, '2022-08-14': 1 } }])
    renderApp()
    openStats('Stretch')

    expect($('h1').textContent).toBe('Stretch')
    expect($('.detail__back').textContent).toBe('Today')
    expect($('.habit').closest('[hidden]')).not.toBeNull()

    click($('.detail__back'))
    expect(document.querySelector('.detail')).toBeNull()
    expect(document.activeElement).toBe($('#habit-h0-stats'))
  })
})

describe('habit strength', () => {
  const strengthFigure = () => document.querySelectorAll('.ui-stat-strip__figure')[2].textContent

  it('reads as a figure out of 100 once a habit has 7 due days', () => {
    store([{ name: 'Walk', createdAt: '2022-08-08T08:00:00.000Z', log: { '2022-08-08': 1, '2022-08-09': 1, '2022-08-10': 1, '2022-08-11': 1, '2022-08-12': 1, '2022-08-13': 1, '2022-08-14': 1 } }])
    renderApp()
    openStats('Walk')
    expect(strengthFigure()).toBe('Strength100out of 100')
  })

  it('waits for 7 due days before showing a figure', () => {
    store([{ name: 'Walk', createdAt: '2022-08-10T08:00:00.000Z', log: { '2022-08-10': 1, '2022-08-11': 1 } }])
    renderApp()
    openStats('Walk')
    expect(strengthFigure()).toBe('Strength–Not enough days yet')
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
    expect($('#stats-range').getAttribute('aria-haspopup')).toBe('listbox')
    click($('#stats-range'))
    expect([...document.querySelectorAll('[role="option"]')].map((option) => option.textContent)).toEqual(['Last 7 days', 'Last 30 days', 'Last 90 days'])
    click($('#stats-range'))
    // 30 days from 17 July, both created on 1 August: Stretch 2 of 14, Call home 1 of 2.
    expect(tiles()[0]).toBe('Completion19%3 of 16 due days')
    expect(tiles()[2]).toBe('Current best2dStretch')
    pick($('#stats-range'), 'Last 7 days')
    expect(tiles()[0]).toBe('Completion43%3 of 7 due days')
    expect($('[role="group"][aria-label="Last 7 days"] .ui-stat-strip')).toBeTruthy()

    const charts = [...document.querySelectorAll('.stats__section [role="group"][aria-describedby]')]
    expect(charts.map((chart) => [chart.getAttribute('aria-labelledby'), document.getElementById(chart.getAttribute('aria-describedby')!)?.textContent])).toEqual([
      ['stats-categories', 'Share of due days done in each category'],
      ['stats-week', 'Habits done out of due, each day'],
      ['stats-heatmap', 'Share of due habits done each day, one column per week'],
    ])
    expect([...document.querySelectorAll('.categories__row')].map((row) => row.textContent)).toEqual(['Health33%', 'Social100%'])
    expect(document.querySelectorAll('.chart__day')).toHaveLength(7)
    expect($('.chart__day:nth-child(7) .visually-hidden').textContent).toBe('Monday: 0 of 0 done')
    expect(document.querySelectorAll('.stats .heatmap__grid .heatmap__cell')).toHaveLength(84)
    expect($('.heatmap__caption').textContent).toContain('3 of 16 due days done; every habit done on 2 days.')
    const rows = [...document.querySelectorAll('.stats .heatmap tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    expect(rows).toHaveLength(12)
    expect(rows.slice(-3)).toEqual([
      ['1 Aug', '0 of 8', '0'],
      ['8 Aug', '3 of 8', '2'],
      ['15 Aug', '0 of 0', '0'],
    ])
    expect($('#stats-badges').closest('section')!.textContent).toContain('3 of 15')
    const shelf = Object.fromEntries(
      [...document.querySelectorAll('.badge')].map((item) => [item.querySelector('.badge__name')!.textContent, item.querySelector('.badge__status')?.textContent ?? null]),
    )
    expect(shelf['Getting started']).toBe('Earned 13 Aug 2022')
    expect(shelf['Three in a row']).toBe('2 of 3 days')
    expect(shelf['Steady weeks']).toBe('0 of 4 weeks')
    expect(shelf['Perfect week']).toBeNull()

    // Phones start with four: the three earned, then the first locked one.
    const list = $(`#${buttonNamed('See all').getAttribute('aria-controls')}`)
    const kept = [...list.querySelectorAll('.badge:not(.badge--extra) .badge__name')].map((name) => name.textContent)
    expect(kept).toEqual(['First step', 'Ambitious', 'Getting started', 'Perfect day'])
    expect([list.className, buttonNamed('See all').getAttribute('aria-expanded')]).toEqual(['badges badges--short', 'false'])
    click(buttonNamed('See all'))
    expect([list.className, buttonNamed('Show fewer').getAttribute('aria-expanded')]).toEqual(['badges', 'true'])
    click(buttonNamed('Show fewer'))
    expect(list.className).toBe('badges badges--short')
  })
})

import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setLocale } from '@essentia/ui'
import { MAX_AMOUNT, type Habit } from '../domain/habits'
import { SHORTCUT_GROUPS } from '../domain/keys'
import { SHORTCUTS_KEY } from '../data/shortcuts'
import { STORAGE_KEY } from '../data/storage'
import { $, buttonNamed, click, openStats, renderApp, setupApp, TODAY, unmount } from './testing'

setupApp()
afterEach(() => setLocale('en-GB'))

function start(habits: Partial<Habit>[] = [
  { name: 'Stretch' },
  { name: 'Read', unit: 'pages', target: 2 },
  { name: 'Walk', log: { [TODAY]: 1 } },
]) {
  const base = { category: 'General', createdAt: '2021-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, ...habit }))))
  renderApp()
}

/** Presses a key on the focused element; false when the app took it. */
function press(key: string, init: KeyboardEventInit = {}) {
  let free = true
  act(() => {
    free = (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true, ...init }))
  })
  return free
}
const control = (index: number) => $(`#habit-h${index}-control`)
const current = () => $('.ui-view-tab[aria-current="true"]').textContent
const amount = () => $('#habit-h1-step-more-amount .habit__figure').textContent
const title = () => $('.ui-title-row__title').textContent
const focus = (element: HTMLElement) => act(() => element.focus())
const dialogTitle = () => document.querySelector('dialog h2')?.textContent
const shortcutsSwitch = () => $<HTMLInputElement>('dialog [role="switch"]')

describe('moving between habits', () => {
  it('goes through the check-ins with J and K and stops at the ends', () => {
    start()
    const order = [...document.querySelectorAll<HTMLElement>('.habit .ui-checkbox__input')]
    expect(order).toHaveLength(3)
    press('j')
    expect(document.activeElement).toBe(order[0])
    press('k')
    expect(document.activeElement).toBe(order[0])
    press('J')
    press('j', { repeat: true })
    expect(document.activeElement).toBe(order[2])
    press('j')
    expect(document.activeElement).toBe(order[2])
    press('k')
    expect(document.activeElement).toBe(order[1])
  })

  it('skips a check-in that cannot take focus, as in the folded Done group', () => {
    start()
    const order = [...document.querySelectorAll<HTMLElement>('.habit .ui-checkbox__input')]
    order[1].focus = () => {}
    focus(order[0])
    press('j')
    expect(document.activeElement).toBe(order[2])
  })

  it('does nothing outside Today', () => {
    start()
    expect(press('ArrowLeft')).toBe(true)
    press('2')
    expect(press('j')).toBe(true)
    expect(document.activeElement?.textContent).toBe('Week')
  })
})

describe('changing an amount', () => {
  it('adds and takes one, keeping focus on the habit as it changes section', () => {
    start()
    focus(control(1))
    press('+', { shiftKey: true })
    expect(amount()).toBe('1 / 2')
    press('+', { repeat: true })
    expect(amount()).toBe('2 / 2')
    expect(control(1).closest('.habit-group--done')).not.toBeNull()
    expect(document.activeElement).toBe(control(1))
    press('-')
    expect(control(1).closest('.habit-group--due')).not.toBeNull()
    expect(document.activeElement).toBe(control(1))
    press('-')
    press('-')
    expect(amount()).toBe('0 / 2')
    expect(document.activeElement).toBe(control(1))
  })

  it('asks for the note as the steppers do, without typing a held + in it, and comes back', () => {
    start([{ name: 'Stretch' }, { name: 'Read', unit: 'pages', target: 2, askNote: true }])
    focus(control(1))
    press('+')
    expect(amount()).toBe('1 / 2')
    expect(document.querySelector('dialog')).not.toBeNull()
    expect(press('+', { repeat: true })).toBe(false)
    click(buttonNamed('Close'))
    expect(document.activeElement).toBe(control(1))
  })

  it('stops at the maximum', () => {
    start([{ name: 'Stretch' }, { name: 'Steps', unit: 'steps', log: { [TODAY]: MAX_AMOUNT } }])
    focus(control(1))
    const before = localStorage.getItem(STORAGE_KEY)
    press('+')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('leaves a yes/no habit and an unfocused list alone', () => {
    start()
    const before = localStorage.getItem(STORAGE_KEY)
    press('+')
    focus(control(0))
    press('+')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })
})

describe('opening things', () => {
  it('opens each view with 1 to 5 and puts focus on its tab', () => {
    start()
    for (const [key, name] of [['2', 'Week'], ['3', 'Month'], ['4', 'Year'], ['5', 'Stats'], ['1', 'Today']]) {
      press(key)
      expect(current()).toBe(name)
      expect(document.activeElement?.textContent).toBe(name)
    }
  })

  it('opens a view from a habit’s page, the one behind it included', () => {
    start()
    openStats('Read')
    press('1')
    expect(document.querySelector('.detail')).toBeNull()
    openStats('Read')
    press('3')
    expect(document.querySelector('.detail')).toBeNull()
    expect(current()).toBe('Month')
  })

  it('opens New habit with N, and a held N does not type in it', () => {
    start()
    expect(press('n')).toBe(false)
    expect(dialogTitle()).toBe('New habit')
    expect(document.activeElement?.id).toBe('add-habit')
    expect(press('n', { repeat: true })).toBe(false)
    const release = (code: string) => act(() => { window.dispatchEvent(new KeyboardEvent('keyup', { code })) })
    release('Shift')
    expect(press('n', { repeat: true })).toBe(false)
    release('n')
    expect(press('n')).toBe(true)
  })
})

describe('changing the period', () => {
  it.each(['2', '3', '4'])('goes back and forth, not past the current one, in view %s', (view) => {
    start()
    press(view)
    const now = title()
    press('ArrowRight')
    expect(title()).toBe(now)
    press('ArrowLeft')
    expect(title()).not.toBe(now)
    press('ArrowRight')
    expect(title()).toBe(now)
    // Focus stays on the tab rather than jumping to an arrow.
    expect(document.activeElement).toBe($('.ui-view-tab[aria-current="true"]'))
  })

  it('moves focus to the arrow when the focused day goes with its month', () => {
    start()
    press('3')
    focus($('.month-day[aria-current="date"]'))
    press('ArrowLeft')
    expect(document.activeElement?.id).toBe('period-earlier')
  })

  it('leaves the arrows to a focused scroll region, a box that scrolls and Shift', () => {
    start()
    press('2')
    const now = title()
    press('ArrowLeft', { shiftKey: true })
    focus($('.week-scroll'))
    expect(press('ArrowLeft')).toBe(true)
    const strip = $('.week-strip')
    strip.style.overflowX = 'auto'
    Object.defineProperty(strip, 'scrollWidth', { value: 900 })
    focus($('.week-strip__chip'))
    expect(press('ArrowLeft')).toBe(true)
    expect(title()).toBe(now)
  })

  it('does not change the view kept behind a habit’s page', () => {
    start()
    press('2')
    const now = $('.workspace__view .ui-title-row__title').textContent
    click($('.week__name'))
    expect(document.querySelector('.detail')).not.toBeNull()
    press('ArrowLeft')
    expect($('.workspace__view .ui-title-row__title').textContent).toBe(now)
  })
})

describe('keys meant for something else', () => {
  it('are left alone while typing, composing, or with a modifier held', () => {
    start()
    focus($('#search'))
    for (const key of ['j', '+', 'n', '2', '?', 'ArrowLeft']) expect(press(key)).toBe(true)
    focus(control(0))
    for (const init of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { modifierAltGraph: true }, { isComposing: true }]) expect(press('2', init)).toBe(true)
    expect(current()).toBe('Today')
    expect(document.querySelector('dialog')).toBeNull()
  })

  it('are left alone with a dialog or a menu open', () => {
    start()
    press('?')
    expect(press('2')).toBe(true)
    click(buttonNamed('Close'))
    click($('.ui-view-menu__button'))
    expect(press('2')).toBe(true)
    expect(current()).toBe('Today')
  })

  it('act once when held, apart from J, K, + and -', () => {
    start()
    for (const key of ['n', '?', '2']) press(key, { repeat: true })
    expect(document.querySelector('dialog')).toBeNull()
    expect(current()).toBe('Today')
  })
})

describe('the shortcuts dialog', () => {
  it('lists every shortcut and gives focus back', () => {
    start()
    const tab = buttonNamed('Stats')
    focus(tab)
    press('?')
    expect(dialogTitle()).toBe('Keyboard shortcuts')
    expect([...document.querySelectorAll('dialog kbd')].map((key) => key.textContent)).toEqual(SHORTCUT_GROUPS.flatMap((group) => group.shortcuts.map(({ label }) => label)))
    click(buttonNamed('Close'))
    expect(document.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(tab)
  })

  it('turns the shortcuts off for this device, and back on from the account panel', () => {
    start()
    expect($('#new-habit').getAttribute('aria-keyshortcuts')).toBe('N')
    press('?')
    click(shortcutsSwitch())
    click(buttonNamed('Close'))
    expect(localStorage.getItem(SHORTCUTS_KEY)).toBe('off')
    unmount()
    renderApp()
    focus(control(1))
    for (const { key } of SHORTCUT_GROUPS.flatMap((group) => group.shortcuts)) expect(press(key)).toBe(true)
    expect(document.activeElement).toBe(control(1))
    expect($('#new-habit').hasAttribute('aria-keyshortcuts')).toBe(false)

    click($('#account-button'))
    const opener = buttonNamed('Keyboard shortcuts')
    click(opener)
    expect(shortcutsSwitch().checked).toBe(false)
    click(shortcutsSwitch())
    click([...document.querySelectorAll<HTMLElement>('dialog')].at(-1)!.querySelector<HTMLElement>('.ui-dialog__close')!)
    expect(document.activeElement).toBe(opener)
    click(buttonNamed('Close'))
    press('2')
    expect(current()).toBe('Week')
  })

  it('says when the browser cannot save the switch', () => {
    start()
    press('?')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    click(shortcutsSwitch())
    expect(shortcutsSwitch().checked).toBe(false)
    expect($('dialog').textContent).toContain('Your browser could not save this choice.')
  })

  it('is in Portuguese in pt-PT', () => {
    act(() => { setLocale('pt-PT') })
    start()
    press('?')
    expect(dialogTitle()).toBe('Atalhos de teclado')
    expect([...document.querySelectorAll('dialog dt')].map((item) => item.textContent)).toContain('Hábito seguinte')
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { setLocale } from '@essentia/ui'
import { $, click, pick, renderApp, setupApp, unmount } from './testing'
import { LAST_VIEW_KEY, OPEN_ON_KEY } from '../data/startView'

setupApp()
afterEach(() => setLocale('en-GB'))

const current = () => $('.ui-view-tab[aria-current="true"]').textContent
const openAccount = () => click($('#account-button'))
const openOnLabel = () => [...document.querySelectorAll<HTMLLabelElement>('dialog label')].find((l) => /^(Open Virtus on|Abrir o Virtus em)$/.test(l.textContent ?? ''))!
const openOnTrigger = () => document.getElementById(openOnLabel().htmlFor)!
const reload = () => {
  unmount()
  renderApp()
}

describe('Open Virtus on', () => {
  it('opens Today on a new device or with cleared storage', () => {
    renderApp()
    expect(current()).toBe('Today')
    expect(localStorage.getItem(OPEN_ON_KEY)).toBeNull()
  })

  it('opens the chosen view after a reload', () => {
    renderApp()
    openAccount()
    pick(openOnTrigger(), 'Week')
    expect(localStorage.getItem(OPEN_ON_KEY)).toBe('week')
    reload()
    expect(current()).toBe('Week')
  })

  it('opens the view left last with Last view used', () => {
    renderApp()
    openAccount()
    pick(openOnTrigger(), 'Last view used')
    click([...document.querySelectorAll<HTMLElement>('.ui-view-tab')].find((tab) => tab.textContent === 'Month')!)
    expect(localStorage.getItem(LAST_VIEW_KEY)).toBe('month')
    reload()
    expect(current()).toBe('Month')
  })

  it('falls back to Today for an unknown stored value', () => {
    localStorage.setItem(OPEN_ON_KEY, 'bogus')
    renderApp()
    expect(current()).toBe('Today')
    localStorage.setItem(OPEN_ON_KEY, 'last')
    localStorage.setItem(LAST_VIEW_KEY, 'bogus')
    reload()
    expect(current()).toBe('Today')
  })

  it('is labelled, keyboard-reachable and translated in pt-PT', () => {
    act(() => { setLocale('pt-PT') })
    renderApp()
    openAccount()
    const trigger = openOnTrigger()
    expect(openOnLabel().textContent).toBe('Abrir o Virtus em')
    expect(trigger.tagName).toBe('BUTTON')
    pick(trigger, 'Última vista usada')
    expect(localStorage.getItem(OPEN_ON_KEY)).toBe('last')
    expect(trigger.textContent).toContain('Última vista usada')
  })

  it('keeps the pick on screen and says so when the browser cannot save it', () => {
    renderApp()
    openAccount()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    pick(openOnTrigger(), 'Week')
    expect(openOnTrigger().textContent).toContain('Week')
    expect(document.querySelector('dialog')?.textContent).toContain('Your browser could not save this choice.')
  })
})

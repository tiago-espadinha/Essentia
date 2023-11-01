import { describe, expect, it } from 'vitest'
import { $, addHabit, buttonNamed, click, renderApp, setupApp, unmount } from './testing'

setupApp()

const summary = () => document.querySelector('.ui-overview__line')?.textContent ?? null
const fold = () => $<HTMLButtonElement>('.habit-group__fold')
const tab = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.ui-view-tab')].find((item) => item.textContent === name)!
const checkIn = (name: string) => {
  const row = [...document.querySelectorAll<HTMLElement>('.habit')].find((item) => item.querySelector('.habit__name')?.textContent === name)!
  click(row.querySelector<HTMLElement>('.habit__check')!)
}

describe('Today on phones', () => {
  it('sums up today in one line, the same band on every view', () => {
    renderApp()
    expect(summary()).toBe('Nothing due today')
    addHabit('Stretch')
    addHabit('Read')
    checkIn('Read')
    expect(summary()).toBe('1/2 done today')
    for (const view of ['Week', 'Month', 'Year', 'Stats']) {
      click(tab(view))
      expect(summary()).toBe('1/2 done today')
    }
  })

  it('folds Done into one row whose button opens and closes it, folded again on the next visit and when it comes back', () => {
    renderApp()
    addHabit('Stretch')
    addHabit('Read')
    checkIn('Read')
    checkIn('Stretch')
    expect(fold().textContent).toBe('Done · 2')
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    const list = $(`#${fold().getAttribute('aria-controls')}`)
    expect(list.className).toBe('habits habits--folded')
    expect(list.querySelectorAll('.habit')).toHaveLength(2)
    click(fold())
    expect(fold().getAttribute('aria-expanded')).toBe('true')
    expect(list.className).toBe('habits')
    click(fold())
    expect(list.className).toBe('habits habits--folded')
    click(fold())
    click(tab('Week'))
    click(tab('Today'))
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    click(fold())
    checkIn('Read')
    checkIn('Stretch')
    expect(document.querySelector('.habit-group__fold')).toBeNull()
    checkIn('Read')
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    unmount()
    renderApp()
    expect(fold().getAttribute('aria-expanded')).toBe('false')
    // To do has no fold.
    expect(document.querySelectorAll('.habit-group__fold')).toHaveLength(1)
  })

  it('shows the create pill on Today only, and New habit in the view menu on every view', () => {
    renderApp()
    addHabit('Stretch')
    expect(document.querySelector('.ui-create-pill')).not.toBeNull()
    click(tab('Week'))
    expect(document.querySelector('.ui-create-pill')).toBeNull()
    click($('.ui-view-menu__button'))
    const action = $<HTMLButtonElement>('[role="menuitem"]')
    expect(action.textContent).toBe('New habit')
    click(action)
    expect($('#new-habit-title').textContent).toBe('New habit')
    click(buttonNamed('Cancel'))
    expect(document.querySelector('dialog')).toBeNull()
    click(tab('Stats'))
    expect(document.querySelector('.ui-create-pill')).toBeNull()
    click(tab('Today'))
    expect(document.querySelector('.ui-create-pill')).not.toBeNull()
  })
})

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ViewMenu } from '../components/ViewMenu'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

function render(element: ReactNode) {
  act(() => root.render(element))
}

const ITEMS = [
  { id: 'today', label: 'Today', hint: 'Tick off today' },
  { id: 'week', label: 'Week', hint: 'Edit the last 7 days' },
  { id: 'stats', label: 'Stats', hint: 'Streaks and totals' },
]

const button = () => container.querySelector<HTMLButtonElement>('.ui-view-menu__button')!
const menu = () => container.querySelector<HTMLElement>('[role="menu"]')
const items = () => [...container.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
const key = (target: Element, name: string) => act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) })

function draw(current = 'week', onSelect = vi.fn()) {
  render(<ViewMenu label="Views" items={ITEMS} current={current} onSelect={onSelect} />)
  return onSelect
}

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('ViewMenu', () => {
  it('is a closed menu button named by the current view and the label', () => {
    draw()
    expect(button().textContent).toBe('Week, Views')
    expect(button().getAttribute('aria-haspopup')).toBe('menu')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(menu()).toBeNull()
  })

  it('opens on the current view, lists every view with its hint and marks the current one', () => {
    draw()
    act(() => button().click())
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(button().getAttribute('aria-controls')).toBe(menu()!.id)
    expect(menu()!.getAttribute('aria-label')).toBe('Views')
    expect(items().map(item => item.textContent)).toEqual(['TodayTick off today', 'WeekEdit the last 7 days', 'StatsStreaks and totals'])
    // The hint describes the item; the name stays the view's label.
    expect(items().map(item => document.getElementById(item.getAttribute('aria-describedby')!)?.textContent)).toEqual(['Tick off today', 'Edit the last 7 days', 'Streaks and totals'])
    expect(items().every(item => item.querySelector('.ui-view-menu__hint')!.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(items().map(item => item.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false'])
    expect(document.activeElement).toBe(items()[1])
  })

  it('moves with the arrow keys, wrapping, and jumps with Home and End', () => {
    draw()
    act(() => button().click())
    key(menu()!, 'ArrowDown')
    expect(document.activeElement).toBe(items()[2])
    key(menu()!, 'ArrowDown')
    expect(document.activeElement).toBe(items()[0])
    key(menu()!, 'ArrowUp')
    expect(document.activeElement).toBe(items()[2])
    key(menu()!, 'Home')
    expect(document.activeElement).toBe(items()[0])
    key(menu()!, 'End')
    expect(document.activeElement).toBe(items()[2])
  })

  it('opens from the keyboard: ArrowDown on the current view, ArrowUp on the last', () => {
    draw('today')
    key(button(), 'ArrowDown')
    expect(document.activeElement).toBe(items()[0])
    key(menu()!, 'Escape')
    key(button(), 'ArrowUp')
    expect(document.activeElement).toBe(items()[2])
  })

  it('closes on Escape and gives focus back to the button', () => {
    draw()
    act(() => button().click())
    key(menu()!, 'Escape')
    expect(menu()).toBeNull()
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(button())
  })

  it('picks a view, closes and returns focus to the button', () => {
    const onSelect = draw()
    act(() => button().click())
    act(() => items()[2]!.click())
    expect(onSelect).toHaveBeenCalledWith('stats')
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('closes on a press outside without taking focus', () => {
    draw()
    act(() => button().click())
    const outside = document.body.appendChild(document.createElement('button'))
    act(() => { outside.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    expect(menu()).toBeNull()
    outside.remove()
  })

  it('closes when Tab leaves the menu', () => {
    draw()
    act(() => button().click())
    key(menu()!, 'Tab')
    expect(menu()).toBeNull()
  })

  it('ends with the action after a rule: arrow keys reach it, and it closes the menu and runs', () => {
    const onAction = vi.fn()
    render(<ViewMenu label="Views" items={ITEMS} current="week" onSelect={vi.fn()} action={{ label: 'New habit', onSelect: onAction }} />)
    act(() => button().click())
    const action = container.querySelector<HTMLButtonElement>('[role="menuitem"]')!
    expect(action.textContent).toBe('New habit')
    expect(action.previousElementSibling!.getAttribute('role')).toBe('separator')
    key(menu()!, 'End')
    expect(document.activeElement).toBe(action)
    key(menu()!, 'ArrowDown')
    expect(document.activeElement).toBe(items()[0])
    act(() => action.click())
    expect(onAction).toHaveBeenCalledOnce()
    expect(menu()).toBeNull()
  })
})

import { act, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MoreMenu } from '../components/MoreMenu'
import { Toast, Toasts, TOAST_MS } from '../components/Toasts'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

function render(element: ReactNode) {
  act(() => root.render(element))
}

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

describe('Toast', () => {
  const onAction = vi.fn()
  const toast = () => container.querySelector('.toast')
  const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

  function Host() {
    const [open, setOpen] = useState(true)
    return (
      <Toasts>
        {open && <Toast text="Deleted “Run”." actionLabel="Undo" onAction={onAction} onClose={() => setOpen(false)} />}
      </Toasts>
    )
  }

  beforeEach(() => {
    vi.useFakeTimers()
    onAction.mockClear()
    render(<Host />)
  })

  it('closes after 5 s', () => {
    expect(TOAST_MS).toBe(5000)
    advance(TOAST_MS - 1)
    expect(toast()).not.toBeNull()
    advance(1)
    expect(toast()).toBeNull()
  })

  it('waits while the pointer is over it, and restarts the clock when it leaves', () => {
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS * 3)
    expect(toast()).not.toBeNull()
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS - 1)
    expect(toast()).not.toBeNull()
    advance(1)
    expect(toast()).toBeNull()
  })

  it('waits while focus is inside, and restarts the clock when it leaves', () => {
    const button = container.querySelector<HTMLButtonElement>('.bar-action')!
    act(() => button.focus())
    advance(TOAST_MS * 3)
    expect(toast()).not.toBeNull()
    act(() => button.blur())
    advance(TOAST_MS - 1)
    expect(toast()).not.toBeNull()
    advance(1)
    expect(toast()).toBeNull()
  })

  it('keeps waiting while focused after the pointer has come and gone', () => {
    act(() => container.querySelector<HTMLButtonElement>('.bar-action')!.focus())
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, relatedTarget: document.body })) })
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS * 2)
    expect(toast()).not.toBeNull()
  })

  it('runs its action on click', () => {
    act(() => container.querySelector<HTMLButtonElement>('.bar-action')!.click())
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})

describe('MoreMenu', () => {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  const button = () => container.querySelector<HTMLButtonElement>('.ui-icon-button')!
  const menu = () => container.querySelector<HTMLElement>('[role="menu"]')
  const items = () => [...container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
  const key = (target: Element, name: string) => act(() => { target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) })

  function draw() {
    render(
      <MoreMenu id="more" label="More actions" menuLabel="Habit actions"
        items={[{ label: 'Edit habit', onSelect: onEdit }, { label: 'Pause', onSelect: vi.fn() }, { label: 'Delete', danger: true, onSelect: onDelete }]} />,
    )
  }

  function open() {
    act(() => button().click())
    return menu()!
  }

  beforeEach(() => {
    onEdit.mockClear()
    onDelete.mockClear()
    draw()
  })

  it('opens on click, names the list from the menuLabel prop, and moves focus to the first item', () => {
    expect(menu()).toBeNull()
    expect(button().getAttribute('aria-expanded')).toBe('false')
    const list = open()
    expect(list.getAttribute('aria-label')).toBe('Habit actions')
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(items()[0])
  })

  it('opens with ArrowDown on the button', () => {
    act(() => button().focus())
    key(button(), 'ArrowDown')
    expect(menu()).not.toBeNull()
  })

  it('moves with the arrows, wrapping at the ends', () => {
    open()
    key(document.activeElement!, 'ArrowDown')
    expect(document.activeElement).toBe(items()[1])
    key(document.activeElement!, 'ArrowDown')
    key(document.activeElement!, 'ArrowDown')
    expect(document.activeElement).toBe(items()[0])
    key(document.activeElement!, 'ArrowUp')
    expect(document.activeElement).toBe(items()[2])
  })

  it('jumps to the first and last items with Home and End', () => {
    open()
    key(document.activeElement!, 'End')
    expect(document.activeElement).toBe(items()[2])
    key(document.activeElement!, 'Home')
    expect(document.activeElement).toBe(items()[0])
  })

  it('closes on Escape and returns focus to the button', () => {
    open()
    key(document.activeElement!, 'Escape')
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('closes on Tab without taking focus back', () => {
    open()
    key(document.activeElement!, 'Tab')
    expect(menu()).toBeNull()
  })

  it('closes on a press outside without moving focus', () => {
    open()
    const outside = document.body.appendChild(document.createElement('p'))
    act(() => { outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) })
    expect(menu()).toBeNull()
    expect(document.activeElement).not.toBe(button())
    outside.remove()
  })

  it('runs the chosen action and closes, with the danger style on the danger item', () => {
    open()
    expect(items()[2]!.className).toContain('ui-more-menu__item--danger')
    act(() => items()[2]!.click())
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(menu()).toBeNull()
  })
})

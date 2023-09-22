import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Select } from '../components/Select'
import { placeTray } from '../domain/tray'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

function render(element: ReactNode) {
  act(() => root.render(element))
}

const OPTIONS = [
  { value: 'manual', label: 'Manual order' },
  { value: 'name', label: 'Name' },
  { value: 'newest', label: 'Newest' },
  { value: 'streak', label: 'Streak' },
] as const

const button = () => container.querySelector<HTMLButtonElement>('#sort')!
const tray = () => container.querySelector<HTMLElement>('[role="listbox"]')
const options = () => [...container.querySelectorAll<HTMLElement>('[role="option"]')]
const activeText = () => document.getElementById(tray()!.getAttribute('aria-activedescendant')!)?.textContent
function key(target: Element, name: string) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  act(() => { target.dispatchEvent(event) })
  return event
}

function draw(value: string = 'name', onChange = vi.fn()) {
  render(
    <>
      <label id="sort-label" htmlFor="sort">Sort habits</label>
      <Select id="sort" labelledBy="sort-label" value={value} options={OPTIONS} onChange={onChange} describedBy="hint" />
      <button type="button" id="after">After</button>
    </>,
  )
  return onChange
}

function nameOf(element: Element) {
  return element.getAttribute('aria-labelledby')!.split(' ').map(id => document.getElementById(id)?.textContent).join(', ')
}

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('Select', () => {
  it('is a closed listbox button named by its label and then its value', () => {
    draw()
    expect(button().getAttribute('aria-haspopup')).toBe('listbox')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(button().getAttribute('aria-describedby')).toBe('hint')
    expect(nameOf(button())).toBe('Sort habits, Name')
    expect(tray()).toBeNull()
  })

  it('opens the tray on a click, with every option and the current one marked and active', () => {
    draw()
    act(() => button().click())
    expect(button().getAttribute('aria-expanded')).toBe('true')
    expect(button().getAttribute('aria-controls')).toBe(tray()!.id)
    expect(nameOf(tray()!)).toBe('Sort habits')
    expect(options().map(option => option.textContent)).toEqual(['Manual order', 'Name', 'Newest', 'Streak'])
    expect(options().map(option => option.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false', 'false'])
    expect(document.activeElement).toBe(tray())
    expect(activeText()).toBe('Name')
  })

  it('opens from the keyboard with the arrows, Enter and Space', () => {
    draw()
    for (const name of ['ArrowDown', 'ArrowUp', 'Enter', ' ']) {
      expect(key(button(), name).defaultPrevented).toBe(true)
      expect(tray()).not.toBeNull()
      key(tray()!, 'Escape')
    }
  })

  it('moves with the arrows, Home and End without wrapping, and picks with Enter', () => {
    const onChange = draw()
    act(() => button().click())
    key(tray()!, 'ArrowDown')
    key(tray()!, 'ArrowDown')
    key(tray()!, 'ArrowDown')
    expect(activeText()).toBe('Streak')
    key(tray()!, 'Home')
    key(tray()!, 'ArrowUp')
    expect(activeText()).toBe('Manual order')
    key(tray()!, 'End')
    expect(activeText()).toBe('Streak')
    key(tray()!, 'Enter')
    expect(onChange).toHaveBeenCalledWith('streak')
    expect(tray()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('picks with Space and does not report an unchanged value', () => {
    const onChange = draw()
    act(() => button().click())
    key(tray()!, ' ')
    expect(onChange).not.toHaveBeenCalled()
    expect(tray()).toBeNull()
  })

  it('closes on Escape without picking and gives focus back to the trigger', () => {
    const onChange = draw()
    act(() => button().click())
    key(tray()!, 'ArrowDown')
    // Cancelled, so a surrounding dialog stays open.
    expect(key(tray()!, 'Escape').defaultPrevented).toBe(true)
    expect(tray()).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(button())
  })

  it('jumps to the option that starts with the typed text and cycles on a repeated letter', () => {
    draw('manual')
    act(() => button().click())
    key(tray()!, 'n')
    expect(activeText()).toBe('Name')
    key(tray()!, 'n')
    expect(activeText()).toBe('Newest')
  })

  it('matches a typed word across several letters', () => {
    vi.useFakeTimers()
    try {
      draw('manual')
      act(() => button().click())
      key(tray()!, 'n')
      key(tray()!, 'e')
      expect(activeText()).toBe('Newest')
      vi.advanceTimersByTime(600)
      key(tray()!, 'm')
      expect(activeText()).toBe('Manual order')
    } finally {
      vi.useRealTimers()
    }
  })

  it('closes when the trigger is pressed again and keeps focus on it', () => {
    draw()
    act(() => button().click())
    act(() => button().click())
    expect(tray()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('picks an option with a click', () => {
    const onChange = draw()
    act(() => button().click())
    act(() => options()[0]!.click())
    expect(onChange).toHaveBeenCalledWith('manual')
    expect(tray()).toBeNull()
  })

  it('closes on a press outside and on Tab', () => {
    draw()
    act(() => button().click())
    act(() => { document.getElementById('after')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) })
    expect(tray()).toBeNull()
    act(() => button().click())
    key(tray()!, 'Tab')
    expect(tray()).toBeNull()
    expect(document.activeElement).toBe(button())
  })

  it('carries an option\'s language on the option and on the shown value', () => {
    render(
      <>
        <label id="lang-label" htmlFor="lang">Language</label>
        <Select id="lang" labelledBy="lang-label" value="pt-PT" onChange={vi.fn()}
          options={[{ value: 'en-GB', label: 'English (UK)', lang: 'en-GB' }, { value: 'pt-PT', label: 'Português (Portugal)', lang: 'pt-PT' }]} />
      </>,
    )
    expect(container.querySelector('#lang-value')!.getAttribute('lang')).toBe('pt-PT')
    act(() => container.querySelector<HTMLButtonElement>('#lang')!.click())
    expect(options().map(option => option.getAttribute('lang'))).toEqual(['en-GB', 'pt-PT'])
  })
})

describe('placeTray', () => {
  const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect

  it('opens below the trigger, at least as wide as it', () => {
    expect(placeTray(rect(40, 100, 200, 44), { width: 120, height: 180 }, { width: 1280, height: 800 }))
      .toEqual({ top: 148, left: 40, minWidth: 200, maxHeight: 636 })
  })

  it('opens above the trigger when there is more room there', () => {
    const place = placeTray(rect(40, 700, 200, 44), { width: 200, height: 180 }, { width: 1280, height: 800 })
    expect(place.top).toBe(700 - 4 - 180)
    expect(place.maxHeight).toBe(680)
  })

  it('opens a short tray above without covering the trigger', () => {
    const place = placeTray(rect(40, 560, 200, 44), { width: 200, height: 100 }, { width: 1280, height: 640 })
    expect(place.top).toBe(560 - 4 - 100)
  })

  it('stays on screen at 320 px: pulled in from the right edge and no wider than the window', () => {
    const place = placeTray(rect(200, 100, 104, 44), { width: 260, height: 180 }, { width: 320, height: 640 })
    expect(place.left).toBe(320 - 16 - 260)
    const wide = placeTray(rect(16, 100, 288, 44), { width: 400, height: 180 }, { width: 320, height: 640 })
    expect(wide.left).toBe(16)
    expect(wide.minWidth).toBe(288)
  })
})

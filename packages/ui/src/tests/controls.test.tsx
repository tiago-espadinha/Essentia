import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button, IconButton } from '../components/Button'
import { Field } from '../components/Field'
import { Chip } from '../components/Chip'
import { BoxDrawing, CheckButton, Checkbox } from '../components/Checkbox'
import { PlusIcon, SearchIcon } from '../components/icons'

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
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('Button', () => {
  it('is a plain button named by its label, secondary by default', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Cancel</Button>)
    const button = container.querySelector('button')!
    expect(button.type).toBe('button')
    expect(button.textContent).toBe('Cancel')
    expect(button.className).toBe('ui-button ui-button--secondary')
    act(() => button.click())
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('shows the variant and an icon that stays out of the name', () => {
    render(<Button variant="primary" icon={<PlusIcon />}>New task</Button>)
    const button = container.querySelector('button')!
    expect(button.classList).toContain('ui-button--primary')
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(button.textContent).toBe('New task')
  })

  it('keeps submit and disabled when asked', () => {
    const onClick = vi.fn()
    render(<form><Button type="submit" variant="danger" disabled onClick={onClick}>Delete</Button></form>)
    const button = container.querySelector('button')!
    expect(button.type).toBe('submit')
    act(() => button.click())
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('IconButton', () => {
  it('is named by its label, with the label as tooltip and the icon hidden', () => {
    render(<IconButton label="Next month" icon={<PlusIcon />} />)
    const button = container.querySelector('button')!
    expect(button.textContent).toBe('Next month')
    expect(button.querySelector('.visually-hidden')?.textContent).toBe('Next month')
    expect(button.title).toBe('Next month')
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('passes pressed and expanded state through', () => {
    render(<IconButton label="Filter" icon={<PlusIcon />} aria-pressed aria-expanded={false} />)
    const button = container.querySelector('button')!
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('Field', () => {
  it('puts a leading icon in the box and takes its name from a label', () => {
    render(<><label htmlFor="quick">Add a task</label><Field id="quick" icon={<SearchIcon />} /></>)
    const input = container.querySelector('input')!
    expect(input.labels?.[0]?.textContent).toBe('Add a task')
    expect(input.parentElement?.className).toBe('ui-field')
    expect(input.previousElementSibling?.tagName.toLowerCase()).toBe('svg')
  })

  it('forwards typing and Enter to the caller', () => {
    const onKeyDown = vi.fn()
    let typed = ''
    render(<Field aria-label="Search notes" icon={<SearchIcon />} onKeyDown={onKeyDown} onChange={event => { typed = event.target.value }} />)
    const input = container.querySelector('input')!
    expect(input.getAttribute('aria-label')).toBe('Search notes')
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(input, 'milk')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(typed).toBe('milk')
    expect(onKeyDown.mock.calls[0]?.[0].key).toBe('Enter')
  })
})

describe('Chip', () => {
  it('is a toggle button that reports pressed and flips on click', () => {
    let pressed = false
    const draw = () => render(<Chip pressed={pressed} onClick={() => { pressed = !pressed; draw() }}>#work</Chip>)
    draw()
    const chip = container.querySelector('button')!
    expect(chip.textContent).toBe('#work')
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    act(() => chip.click())
    expect(chip.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('an applied Chip', () => {
  it('is a plain button, not a toggle, since pressing it removes the filter', () => {
    render(<Chip applied aria-label="Remove filter #work">#work</Chip>)
    const chip = document.querySelector('.ui-chip')!
    expect(chip.hasAttribute('aria-pressed')).toBe(false)
    expect(chip.classList.contains('ui-chip--applied')).toBe(true)
  })
})

describe('Checkbox', () => {
  it('is a native checkbox named by the caller, with a hidden tick', () => {
    const onChange = vi.fn()
    render(<Checkbox aria-label="Done: Buy milk" checked={false} onChange={onChange} />)
    const box = container.querySelector('input')!
    expect(box.type).toBe('checkbox')
    expect(box.getAttribute('aria-label')).toBe('Done: Buy milk')
    expect(box.labels?.[0]?.textContent).toBe('')
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    act(() => box.click())
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('toggles from its wider touch area and keeps the caller label', () => {
    render(<><Checkbox id="done" defaultChecked={false} /><label htmlFor="done">Buy milk</label></>)
    const box = container.querySelector('input')!
    expect(box.labels?.[1]?.textContent).toBe('Buy milk')
    act(() => box.closest('label')!.click())
    expect(box.checked).toBe(true)
  })

  it('draws its own box and tick in the current colour', () => {
    render(<Checkbox aria-label="Done" defaultChecked={false} />)
    const paths = container.querySelectorAll('svg.ui-checkbox__mark path')
    expect(paths).toHaveLength(2)
    expect(paths[1]!.getAttribute('class')).toBe('ui-checkbox__tick')
    expect(container.querySelector('svg')!.getAttribute('stroke')).toBe('currentColor')
  })

  it('hatches part of an amount in the accent, and not once it is checked', () => {
    render(<Checkbox aria-label="Read: 20 of 30 min" checked={false} progress={2 / 3} onChange={() => {}} />)
    const label = container.querySelector('label')!
    expect(label.classList.contains('ui-checkbox--partial')).toBe(true)
    const fill = container.querySelector<HTMLElement>('.ui-checkbox__fill')!
    expect(fill.style.getPropertyValue('--checkbox-progress')).toBe(String(2 / 3))
    render(<Checkbox aria-label="Read: 30 of 30 min" checked progress={1} onChange={() => {}} />)
    expect(container.querySelectorAll('.ui-checkbox__fill')).toHaveLength(0)
  })

  it('draws no hatching with nothing logged', () => {
    render(<Checkbox aria-label="Read" checked={false} progress={0} onChange={() => {}} />)
    expect(container.querySelector('.ui-checkbox__fill')).toBeNull()
    expect(container.querySelector('label')!.classList.contains('ui-checkbox--partial')).toBe(false)
  })

  it('marks the inline size', () => {
    render(<Checkbox aria-label="Done" inline />)
    expect(container.querySelector('label')?.className).toBe('ui-checkbox ui-checkbox--inline')
  })
})

describe('CheckButton', () => {
  it('is a button named by the caller, drawn as the box, with the tick when checked', () => {
    const onClick = vi.fn()
    render(<CheckButton aria-label="Water, 8 / 8 glasses today" aria-haspopup="dialog" checked onClick={onClick} />)
    const box = container.querySelector('button')!
    expect(box.type).toBe('button')
    expect(box.getAttribute('aria-label')).toBe('Water, 8 / 8 glasses today')
    expect(box.closest('.ui-checkbox')!.classList.contains('ui-checkbox--checked')).toBe(true)
    expect(container.querySelector('svg.ui-checkbox__mark')!.getAttribute('aria-hidden')).toBe('true')
    act(() => box.click())
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('hatches part of an amount, and draws neither with nothing logged', () => {
    render(<CheckButton aria-label="Read" checked={false} progress={0.25} />)
    expect(container.querySelector('.ui-checkbox')!.classList.contains('ui-checkbox--partial')).toBe(true)
    expect(container.querySelector<HTMLElement>('.ui-checkbox__fill')!.style.getPropertyValue('--checkbox-progress')).toBe('0.25')
    render(<CheckButton aria-label="Read" checked={false} progress={0} />)
    expect(container.querySelector('.ui-checkbox')!.className).toBe('ui-checkbox')
    expect(container.querySelector('.ui-checkbox__fill')).toBeNull()
  })
})

describe('BoxDrawing', () => {
  const strokes = () => [...container.querySelectorAll('path')].map((path) => path.getAttribute('d'))

  it('draws the same box and tick as a Checkbox with that id, with nothing to focus or name', () => {
    render(<Checkbox aria-label="Read" id="read" checked readOnly />)
    const drawn = strokes()
    render(<BoxDrawing mark="tick" name="read" />)
    expect(strokes()).toEqual(drawn)
    expect(container.querySelector('input, button')).toBeNull()
    expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('is empty without a mark, and crossed on a missed day', () => {
    render(<BoxDrawing />)
    expect(strokes()).toHaveLength(1)
    render(<BoxDrawing mark="cross" />)
    expect(container.querySelector('.ui-box-drawing__cross')).not.toBeNull()
  })
})

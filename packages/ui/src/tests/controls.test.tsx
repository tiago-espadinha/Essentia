import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Button, IconButton } from '../components/Button'
import { Field } from '../components/Field'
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

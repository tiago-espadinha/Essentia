import { act, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeskLayout, DeskSection, DeskSidebar, FindSheet } from '../components/Desk'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
// jsdom has <dialog> without showModal.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true }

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
})

const VIEWS = [{ id: 'today', label: 'Today' }, { id: 'week', label: 'Week' }, { id: 'stats', label: 'Stats' }]

function Desk() {
  const [view, setView] = useState('today')
  return (
    <DeskLayout sidebar={
      <DeskSidebar label="Overview and filters"
        summary={<p>3/6</p>}
        filters={<DeskSection id="categories" title="Categories"><button type="button">Mind</button></DeskSection>} />
    }>
      <nav aria-label="Views">
        {VIEWS.map(item => (
          <button key={item.id} type="button" aria-current={item.id === view ? 'true' : undefined} onClick={() => setView(item.id)}>{item.label}</button>
        ))}
      </nav>
      <h1>{view}</h1>
    </DeskLayout>
  )
}

describe('Desk shell', () => {
  it('puts a named sidebar before the pane and its content', () => {
    render(<Desk />)
    const side = container.querySelector('aside')!
    expect(side.getAttribute('aria-label')).toBe('Overview and filters')
    const order = [...container.querySelectorAll('aside, nav, h1')].map(element => element.tagName)
    expect(order).toEqual(['ASIDE', 'NAV', 'H1'])
  })

  it('names a sidebar section by its title', () => {
    render(<Desk />)
    const section = container.querySelector('[role="group"]')!
    expect(document.getElementById(section.getAttribute('aria-labelledby')!)?.textContent).toBe('Categories')
  })

  it('swaps only the pane, keeping the same sidebar and its scroll', () => {
    render(<Desk />)
    const side = container.querySelector('aside')!
    side.scrollTop = 120
    const tabs = [...container.querySelectorAll<HTMLButtonElement>('nav button')]
    expect(tabs.map(tab => tab.getAttribute('aria-current'))).toEqual(['true', null, null])
    act(() => tabs[1]!.click())
    expect(container.querySelector('h1')?.textContent).toBe('week')
    expect(tabs[1]!.getAttribute('aria-current')).toBe('true')
    expect(tabs[0]!.getAttribute('aria-current')).toBeNull()
    expect(container.querySelector('aside')).toBe(side)
    expect(side.scrollTop).toBe(120)
  })

  it('renders the sidebar without filters', () => {
    render(<DeskSidebar label="Overview" summary={<p>0</p>} />)
    expect(container.querySelector('.ui-desk__filters')).toBeNull()
  })

  it('starts the find sheet on the marked control even when a text field comes first', () => {
    render(<FindSheet returnFocusId="find" onClear={vi.fn()} onClose={vi.fn()}><input aria-label="Search" /><button data-autofocus>Sort</button></FindSheet>)
    expect(document.activeElement).toBe(container.querySelector('button[data-autofocus]'))
  })

  it('starts on Done when asked to, instead of the text field', () => {
    render(<FindSheet returnFocusId="find" focusDone onClear={vi.fn()} onClose={vi.fn()}><input aria-label="Search" /></FindSheet>)
    expect(document.activeElement?.textContent).toBe('Done')
  })

  it('frames the app\'s search and filters in a titled sheet with Clear all and Done', () => {
    const onClear = vi.fn()
    const onClose = vi.fn()
    render(<FindSheet returnFocusId="find" onClear={onClear} onClose={onClose}><input aria-label="Search" /></FindSheet>)
    const dialog = container.querySelector('dialog')!
    expect(dialog.open).toBe(true)
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe('Find')
    expect(document.activeElement).toBe(dialog.querySelector('input'))
    const footer = [...dialog.querySelectorAll<HTMLButtonElement>('.ui-dialog__footer button')]
    expect(footer.map(button => button.textContent)).toEqual(['Clear all', 'Done'])
    act(() => footer[0]!.click())
    expect(onClear).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()
    act(() => footer[1]!.click())
    expect(onClose).toHaveBeenCalledOnce()
  })
})

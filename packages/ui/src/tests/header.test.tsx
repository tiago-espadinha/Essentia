import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppHeader, CreatePill } from '../components/AppHeader'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root

function render(element: ReactNode) {
  act(() => root.render(element))
}

const names = (elements: Iterable<Element>) => [...elements].map(element => element.textContent)

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en-GB'
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

describe('AppHeader', () => {
  it('is a banner with the back link, the name, then create, theme and account in that order', () => {
    render(<AppHeader name="Acta" create={<button type="button">New task</button>} account={<button type="button">Account</button>} />)
    const header = container.querySelector('header')!
    const link = header.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/')
    expect(link.textContent).toBe('Back to Essentia')
    expect(header.querySelector('.ui-app-header__name')?.textContent).toBe('Acta')
    expect(header.querySelector('h1, h2')).toBeNull()
    expect(names(header.querySelectorAll('button'))).toEqual(['New task', 'Account'])
  })

  it('draws the tagline once, before the name, only when one is given', () => {
    render(<AppHeader name="Virtus" tagline="Your habits" />)
    const name = container.querySelector('.ui-app-header__name')!
    expect(names(name.children)).toEqual(['Your habits', 'Virtus'])
    expect(name.querySelectorAll('[aria-hidden], [aria-label]')).toHaveLength(0)
    render(<AppHeader name="Virtus" />)
    expect(container.querySelector('.ui-app-header__tagline')).toBeNull()
  })

  it('on the hub has no back link and puts Search before the theme toggle', () => {
    render(<AppHeader name="Essentia" backLink={false} actions={<button type="button">Search</button>} account={<button type="button">Account</button>} />)
    const header = container.querySelector('header')!
    expect(header.querySelector('a')).toBeNull()
    expect(header.className).toBe('ui-app-header ui-app-header--home')
    expect(names(header.querySelectorAll('button'))).toEqual(['Search', 'Account'])
  })

  it('shows views as a named navigation that marks and changes the current view', () => {
    let current = 'today'
    const draw = () => render(<AppHeader name="Virtus" views={{
      label: 'Views',
      items: [{ id: 'today', label: 'Today' }, { id: 'week', label: 'Week' }, { id: 'stats', label: 'Stats' }],
      current,
      onSelect: id => { current = id; draw() },
    }} />)
    draw()
    const nav = container.querySelector('nav')!
    expect(nav.getAttribute('aria-label')).toBe('Views')
    const tabs = [...nav.querySelectorAll('button')]
    expect(names(tabs)).toEqual(['Today', 'Week', 'Stats'])
    expect(tabs.map(tab => tab.getAttribute('aria-current'))).toEqual(['true', null, null])
    act(() => tabs[2]!.click())
    expect(current).toBe('stats')
    expect(tabs.map(tab => tab.getAttribute('aria-current'))).toEqual([null, null, 'true'])
    expect(container.querySelector('header')!.classList).toContain('ui-app-header--views')
  })

  it('reaches every control in reading order from the keyboard', () => {
    render(<AppHeader name="Virtus" views={{ label: 'Views', items: [{ id: 'today', label: 'Today' }], current: 'today', onSelect: vi.fn() }}
      create={<button type="button">New habit</button>} account={<button type="button">Account</button>} />)
    const focusable = [...container.querySelectorAll<HTMLElement>('a, button')]
    expect(focusable.every(element => element.tabIndex === 0)).toBe(true)
    expect(names(focusable)).toEqual(['Back to Essentia', 'Today', 'New habit', 'Account'])
  })

  it('keeps the old header for apps that do not ask for the view menu', () => {
    render(<AppHeader name="Merces" views={{ label: 'Views', items: [{ id: 'month', label: 'Month' }], current: 'month', onSelect: vi.fn() }} />)
    expect(container.querySelector('header')!.className).toBe('ui-app-header ui-app-header--views')
    expect(container.querySelector('.ui-view-menu')).toBeNull()
  })

  it('with the view menu has the tabs, the menu button, then create, and keeps the name as text', () => {
    render(<AppHeader name="Virtus" icon="virtus" viewMenu views={{ label: 'Views', items: [{ id: 'today', label: 'Today' }, { id: 'week', label: 'Week' }], current: 'week', onSelect: vi.fn() }}
      create={<button type="button">New habit</button>} />)
    const header = container.querySelector('header')!
    expect(header.className).toBe('ui-app-header ui-app-header--menu')
    expect(header.querySelector('.ui-app-header__title')?.textContent).toBe('Virtus')
    expect(names(header.querySelectorAll('.ui-view-tab'))).toEqual(['Today', 'Week'])
    expect(names(header.querySelectorAll('a, button'))).toEqual(['Back to Essentia', 'Today', 'Week', 'Week, Views', 'New habit'])
  })

  it('has no nav without views and no create box without a create action', () => {
    render(<AppHeader name="Folio" />)
    expect(container.querySelector('nav')).toBeNull()
    expect(container.querySelector('.ui-app-header__create')).toBeNull()
  })

  it("draws the app's icon before the name, hidden from assistive tech, leaving the name as it was", () => {
    render(<AppHeader name="Merces" icon="merces" />)
    const name = container.querySelector('.ui-app-header__name')!
    const icon = name.firstElementChild!
    expect(icon.tagName.toLowerCase()).toBe('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('width')).toBe('20')
    expect(name.textContent).toBe('Merces')
  })

  it('has no icon when none is given', () => {
    render(<AppHeader name="Folio" />)
    expect(container.querySelector('.ui-app-header__name svg')).toBeNull()
  })
})

describe('CreatePill', () => {
  it('is the primary button named by its label, with a hidden plus icon', () => {
    const onClick = vi.fn()
    render(<CreatePill label="New task" onClick={onClick} />)
    const pill = container.querySelector('button')!
    expect(pill.textContent).toBe('New task')
    expect(pill.classList).toContain('ui-button--primary')
    expect(pill.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    act(() => pill.click())
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('takes an id, so a dialog it opened can give focus back to it', () => {
    render(<CreatePill id="new-thing-pill" label="New task" onClick={() => {}} />)
    expect(container.querySelector('button')!.id).toBe('new-thing-pill')
  })
})

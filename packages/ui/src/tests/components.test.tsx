import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { Dialog } from '../components/Dialog'
import { HubLink } from '../components/HubLink'
import { AccentSelect } from '../components/AccentSelect'
import { Preferences } from '../components/Preferences'
import { THEME_KEY } from '../domain/theme'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

// jsdom has <dialog> without its methods; the browser's focus trap and Esc are not emulated.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.open = true
}

let container: HTMLElement
let root: Root

function render(element: ReactNode) {
  act(() => root.render(element))
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.lang = 'en-GB'
  delete document.documentElement.dataset.theme
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AccentSelect', () => {
  const button = (name: string) =>
    Array.from(container.querySelectorAll('button')).find((el) => el.textContent === name)!
  const pressed = () =>
    Array.from(container.querySelectorAll('button[aria-pressed="true"]'), (el) => el.textContent)

  it('offers named palettes as buttons and saves the one clicked', () => {
    delete document.documentElement.dataset.accent
    render(<AccentSelect />)
    const group = container.querySelector('fieldset')!
    const buttons = Array.from(group.querySelectorAll('button'))
    expect(group.querySelector('legend')?.textContent).toBe('Accent')
    expect(buttons.map((el) => el.textContent)).toEqual(['Cobalt', 'Terracotta', 'Violet'])
    expect(buttons.map((el) => el.type)).toEqual(['button', 'button', 'button'])
    expect(buttons.map((el) => el.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false'])
    expect(buttons.map((el) => el.querySelector('[aria-hidden="true"]')?.getAttribute('data-swatch')))
      .toEqual(['cobalt', 'terracotta', 'violet'])
    act(() => button('Terracotta').click())
    expect(pressed()).toEqual(['Terracotta'])
    expect(document.documentElement.dataset.accent).toBe('terracotta')
    expect(localStorage.getItem('essentia-accent')).toBe('terracotta')
    expect(container.querySelector('[role="status"]')?.textContent).toBe('')
  })

  it('shows a stored blue as Cobalt', () => {
    document.documentElement.dataset.accent = 'blue'
    render(<AccentSelect />)
    expect(pressed()).toEqual(['Cobalt'])
  })

  it('announces unsaved choice when persistence fails and clears feedback on retry', () => {
    render(<AccentSelect />)
    const group = container.querySelector('fieldset')!
    const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    act(() => button('Violet').click())
    expect(pressed()).toEqual(['Violet'])
    expect(group.getAttribute('aria-describedby')).toBe(container.querySelector('[role="status"]')?.id)
    expect(container.querySelector('[role="status"]')?.textContent).toContain('could not save')
    act(() => {
      document.documentElement.dataset.accent = 'cobalt'
      window.dispatchEvent(new Event('essentia-accent-change'))
    })
    expect(pressed()).toEqual(['Cobalt'])
    expect(container.querySelector('[role="status"]')?.textContent).toBe('')
    save.mockRestore()
    act(() => button('Terracotta').click())
    expect(container.querySelector('[role="status"]')?.textContent).toBe('')
    expect(group.hasAttribute('aria-describedby')).toBe(false)
  })
})

describe('HubLink', () => {
  it('links to the hub at the site root with a descriptive name', () => {
    render(<HubLink />)
    const link = container.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/')
    expect(link.textContent).toBe('Back to Essentia')
  })

  it('steps back inside the app as a button when given a back action', () => {
    const onClick = vi.fn()
    render(<HubLink back={{ label: 'Back to Week', onClick }} />)
    expect(container.querySelector('a')).toBeNull()
    const button = container.querySelector('button')!
    expect(button.textContent).toBe('Back to Week')
    button.click()
    expect(onClick).toHaveBeenCalledOnce()
  })
})

describe('Dialog', () => {
  function open(onClose = vi.fn()) {
    const opener = document.body.appendChild(document.createElement('button'))
    opener.id = 'opener'
    onTestFinished(() => opener.remove())
    render(
      <Dialog title="Rename" titleId="rename-title" returnFocusId="opener" onClose={onClose}>
        <input aria-label="Name" />
      </Dialog>,
    )
    return { dialog: container.querySelector('dialog')!, opener, onClose }
  }

  it('opens as a modal named by its title, focused on its first field', () => {
    const { dialog } = open()
    expect(dialog.open).toBe(true)
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Rename')
    expect(document.activeElement).toBe(dialog.querySelector('input'))
  })

  it('closes from its close button and from the backdrop, not from a click inside', () => {
    const { dialog, onClose } = open()
    act(() => dialog.querySelector('input')!.click())
    expect(onClose).not.toHaveBeenCalled()
    act(() => dialog.querySelector<HTMLButtonElement>('button')!.click())
    act(() => dialog.click())
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('names its close button, drawn as a line icon', () => {
    const { dialog } = open()
    const close = dialog.querySelector<HTMLButtonElement>('.ui-dialog__header button')!
    expect(close.textContent).toBe('Close')
    expect(close.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('puts the footer after the content, in source order, inside the tab cycle', () => {
    render(<Dialog title="Edit" titleId="edit-title" returnFocusId="opener" onClose={vi.fn()}
      footer={<><button type="button">Delete</button><button type="button">Cancel</button><button type="button">Save</button></>}>
      <input aria-label="Amount" />
    </Dialog>)
    const footer = container.querySelector('.ui-dialog__footer')!
    expect(footer.previousElementSibling?.tagName.toLowerCase()).toBe('input')
    expect([...footer.querySelectorAll('button')].map(button => button.textContent)).toEqual(['Delete', 'Cancel', 'Save'])
    const save = footer.lastElementChild as HTMLButtonElement
    act(() => {
      save.focus()
      save.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    })
    expect(document.activeElement?.textContent).toBe('Close')
  })

  it('centred, has no close button and still closes from the backdrop', () => {
    const onClose = vi.fn()
    render(<Dialog title="Read" titleId="read" returnFocusId="opener" onClose={onClose} centred footer={<button type="button">Cancel</button>}>
      <input aria-label="Amount" />
    </Dialog>)
    const dialog = container.querySelector('dialog')!
    expect(dialog.className).toBe('ui-dialog ui-dialog--centred')
    expect([...dialog.querySelectorAll('button')].map(button => button.textContent)).toEqual(['Cancel'])
    act(() => dialog.click())
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('centred, keeps to the part of the page a phone keyboard leaves in view', () => {
    const view = Object.assign(new EventTarget(), { offsetTop: 0, height: 667, scale: 1 })
    vi.stubGlobal('visualViewport', view)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(667)
    onTestFinished(() => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })
    render(<Dialog title="Read" titleId="read" returnFocusId="opener" onClose={vi.fn()} centred><input aria-label="Amount" /></Dialog>)
    const { style } = container.querySelector('dialog')!
    expect([style.top, style.bottom]).toEqual(['0px', '0px'])
    Object.assign(view, { offsetTop: 20, height: 377 })
    view.dispatchEvent(new Event('resize'))
    expect([style.top, style.bottom]).toEqual(['20px', '270px'])
    expect(style.maxHeight).toContain('377px')
    // Pinch zoom also shrinks the visible part, but the dialog stays in the middle of the page.
    Object.assign(view, { height: 200, scale: 2 })
    view.dispatchEvent(new Event('resize'))
    expect([style.top, style.bottom]).toEqual(['', ''])
    expect(style.maxHeight).toBe('')
  })

  it('has no footer box without a footer', () => {
    open()
    expect(container.querySelector('.ui-dialog__footer')).toBeNull()
  })

  it('hands focus back to its opener when it goes', () => {
    const { opener } = open()
    render(null)
    expect(document.activeElement).toBe(opener)
  })

  it('wraps Tab between the first and last controls, skipping disabled controls', () => {
    render(<Dialog title="Account" titleId="account" returnFocusId="opener" onClose={vi.fn()}>
      <a href="/virtus/">Virtus</a>
      <button disabled>Unavailable</button>
      <button>Sign out</button>
    </Dialog>)
    const buttons = container.querySelectorAll('button')
    const first = buttons[0]!
    const last = buttons[2]!
    act(() => {
      last.focus()
      last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    })
    expect(document.activeElement).toBe(first)
    act(() => first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(last)
  })

  it('without onClose, must be answered: no close button, and Esc is refused', () => {
    render(
      <Dialog title="Keep these?" titleId="keep-title" returnFocusId="opener">
        <button type="button">Keep</button>
      </Dialog>,
    )
    const dialog = container.querySelector('dialog')!
    expect([...dialog.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Keep'])
    expect(dialog.classList).toContain('ui-dialog--question')
    const esc = new Event('cancel', { cancelable: true })
    act(() => dialog.dispatchEvent(esc))
    expect(esc.defaultPrevented).toBe(true)
    act(() => dialog.click())
    expect(dialog.open).toBe(true)
    // Closed anyway, as Chrome allows on a repeated Esc: it opens again.
    dialog.open = false
    act(() => dialog.dispatchEvent(new Event('close')))
    expect(dialog.open).toBe(true)
  })

  it('as a sheet, draws a named Back before the title, whose heading can take focus', () => {
    const onBack = vi.fn()
    render(<Dialog title="Change password" titleId="sub-title" returnFocusId="opener" onClose={vi.fn()} sheet
      back={{ label: 'Back to account', onClick: onBack }}><p>Body</p></Dialog>)
    const dialog = container.querySelector('dialog')!
    expect(dialog.classList).toContain('ui-dialog--sheet')
    const [back, close] = dialog.querySelectorAll<HTMLButtonElement>('.ui-dialog__header button')
    expect([back!.textContent, close!.textContent]).toEqual(['Back to account', 'Close'])
    act(() => back!.click())
    expect(onBack).toHaveBeenCalledOnce()
    const heading = document.getElementById('sub-title')!
    heading.focus()
    expect(document.activeElement).toBe(heading)
  })
})

describe('Preferences', () => {
  it('groups Theme, Language and Accent under On this device and says where they apply', () => {
    render(<Preferences />)
    const section = container.querySelector('section')!
    expect(section.getAttribute('aria-labelledby')).toBe(container.querySelector('h3')?.id)
    expect(container.querySelector('h3')?.textContent).toBe('On this device')
    expect([...container.querySelectorAll('legend')].map((legend) => legend.textContent)).toEqual(['Theme', 'Accent'])
    expect([...container.querySelectorAll('label')].map((label) => label.textContent))
      .toEqual(['Light', 'Dark', 'Match system', 'Language'])
    expect([...container.querySelectorAll('button[aria-pressed]')].map((button) => button.textContent))
      .toEqual(['Cobalt', 'Terracotta', 'Violet'])
    expect(container.textContent).toContain('Applies to every app in this browser.')
  })

  it('shows an app\'s own rows after the shared ones', () => {
    render(<Preferences><p id="app-row">Open on</p></Preferences>)
    const section = container.querySelector('section')!
    expect(section.lastElementChild?.id).toBe('app-row')
  })

  it('keeps every choice for the page and shows each save failure', () => {
    render(<Preferences />)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const language = container.querySelector<HTMLButtonElement>('[aria-haspopup="listbox"]')!
    const violet = [...container.querySelectorAll('button')].find((button) => button.textContent === 'Violet')!
    act(() => container.querySelector<HTMLInputElement>('input[value="dark"]')!.click())
    act(() => violet.click())
    act(() => language.click())
    act(() => container.querySelector<HTMLElement>('[role="option"][lang="pt-PT"]')!.click())
    expect(violet.getAttribute('aria-pressed')).toBe('true')
    expect(violet.textContent).toBe('Violeta')
    expect(language.textContent).toBe('Português (Portugal)')
    expect(document.documentElement.dataset.theme).toBe('dark')
    const messages = [...container.querySelectorAll('[role="status"]')].map((status) => status.textContent)
    expect(messages).toEqual([
      'Tema alterado nesta página. O navegador não conseguiu guardá-lo.',
      'Idioma alterado nesta página. O navegador não conseguiu guardá-lo.',
      'Cor alterada nesta página. O navegador não conseguiu guardá-la.',
    ])
    expect(container.textContent).toContain('Aplica-se a todas as aplicações neste navegador.')
  })
})

describe('ThemeSelect', () => {
  it('checks the stored choice, Match system without one, and marks it for first focus', () => {
    render(<Preferences />)
    const checked = () => container.querySelector<HTMLInputElement>('input[type="radio"]:checked')!
    expect(checked().value).toBe('system')
    expect(checked().hasAttribute('data-autofocus')).toBe(true)
    act(() => container.querySelector<HTMLInputElement>('input[value="light"]')!.click())
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(checked().value).toBe('light')
    act(() => container.querySelector<HTMLInputElement>('input[value="system"]')!.click())
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(container.querySelectorAll('[data-autofocus]')).toHaveLength(1)
  })
})

import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { $, buttonNamed, click, newNote, noteAction, press, renderApp, rowNamed, savedNotes, setupApp, writeBody } from './testing'

setupApp()

const PHONE = '(width < 768px)'
let phone = true
const listeners = new Set<() => void>()

beforeEach(() => {
  phone = true
  listeners.clear()
  history.replaceState(null, '')
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return phone && query === PHONE },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
})

const view = () => $('main').dataset.view
const held = () => history.state?.folioNote === true
const menuItems = () => [...document.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]')]
/** Waits for the step through history under way, which jsdom takes in later tasks. */
const settle = () => act(() => new Promise<void>((resolve) => {
  window.addEventListener('popstate', () => setTimeout(resolve), { once: true })
}))

async function browser(move: 'back' | 'forward') {
  history[move]()
  await settle()
}

async function twoNotesOnTheList() {
  renderApp()
  newNote('A')
  newNote('B')
  click(buttonNamed('Back to Recent'))
  await settle()
}

describe('back from a note on a phone', () => {
  it('returns to the list on the browser’s Back, with focus on the note’s row, and Forward reopens it', async () => {
    await twoNotesOnTheList()
    click(rowNamed('A'))
    expect(held()).toBe(true)
    await browser('back')
    expect(view()).toBe('list')
    expect(document.activeElement).toBe(rowNamed('A'))
    await browser('forward')
    expect(view()).toBe('editor')
    expect($<HTMLTextAreaElement>('#note-title').value).toBe('A')
    expect(document.activeElement).toBe($('#note-title'))
    // The browser would put back the scroll it saved, hiding the focused row.
    expect(history.scrollRestoration).toBe('manual')
  })

  it('uses up its history entry when left by the header arrow', async () => {
    await twoNotesOnTheList()
    const step = vi.spyOn(history, 'back')
    click(rowNamed('A'))
    click(buttonNamed('Back to Recent'))
    await settle()
    expect(step).toHaveBeenCalledTimes(1)
    expect(held()).toBe(false)
    expect(view()).toBe('list')
    expect(document.activeElement).toBe(rowNamed('A'))
  })

  it('keeps one entry when another note opens before the step back arrives', async () => {
    await twoNotesOnTheList()
    click(rowNamed('A'))
    click(buttonNamed('Back to Recent'))
    click(rowNamed('B'))
    await settle()
    expect(view()).toBe('editor')
    expect(held()).toBe(true)
    await browser('back')
    expect(view()).toBe('list')
  })

  it('gives the arrow back to the hub on the list', async () => {
    await twoNotesOnTheList()
    expect($<HTMLAnchorElement>('.ui-hub-link').getAttribute('href')).toBe('/')
  })
})

describe('the note page on a phone', () => {
  it('puts Pin in More as a ticked item, and keeps focus on its button', () => {
    renderApp()
    newNote('A')
    expect(document.querySelector('.editor__bar')).toBeNull()
    click(buttonNamed('More actions'))
    expect(menuItems().map((item) => item.textContent)).toEqual(['Pin', 'Convert to markdown', 'Versions', 'Delete'])
    expect(menuItems()[0].getAttribute('aria-checked')).toBe('false')
    click(menuItems()[0])
    expect(savedNotes()[0].pinned).toBe(true)
    expect(document.activeElement).toBe($('#more-button'))
    click(buttonNamed('More actions'))
    expect(menuItems()[0].getAttribute('aria-checked')).toBe('true')
    press(menuItems()[0], 'ArrowDown')
    expect(document.activeElement).toBe(menuItems()[1])
  })

  it('puts the date and word count together', () => {
    renderApp()
    newNote('A')
    writeBody('<p>two words</p>')
    expect($('.editor__dateline .editor__count').textContent).toContain('2 words')
    expect(document.querySelector('.editor__meta .editor__count')).toBeNull()
  })

  it('has formatting at the bottom, and Write and Preview for markdown', () => {
    renderApp()
    newNote('A')
    expect($('.editor__dock [role="toolbar"]')).toBeTruthy()
    noteAction('Convert to markdown')
    click(buttonNamed('Convert'))
    expect($('.editor__dock [role="toolbar"]')).toBeTruthy()
    click(buttonNamed('Preview'))
    expect(document.querySelector('.editor__dock')).toBeNull()
    click(buttonNamed('Write'))
    expect($('.editor__dock [role="toolbar"]')).toBeTruthy()
  })

  it('keeps the selection when a formatting button is pressed', () => {
    renderApp()
    newNote('A')
    const pressed = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    act(() => { $('.editor__dock .toolbar__button').dispatchEvent(pressed) })
    expect(pressed.defaultPrevented).toBe(true)
  })

  it('keeps the text when the window widens past a phone and back', () => {
    renderApp()
    newNote('A')
    writeBody('<p>kept</p>')
    const body = $('.editor__body')
    for (const next of [false, true]) {
      phone = next
      act(() => listeners.forEach((listener) => listener()))
      expect($('.editor__body')).toBe(body)
      expect(body.textContent).toBe('kept')
    }
  })
})

describe('the keyboard on a phone', () => {
  const viewport = () => Object.assign(new EventTarget(), { height: 700, offsetTop: 0, scale: 1 })
  const size = () => ['--view-top', '--view-height'].map((name) => document.documentElement.style.getPropertyValue(name))

  it('fits an open note to the part of the screen in view, and lets go on leaving', () => {
    const screen = viewport()
    vi.stubGlobal('visualViewport', screen)
    renderApp()
    expect(size()).toEqual(['', ''])
    newNote('A')
    expect(size()).toEqual(['0px', '700px'])
    Object.assign(screen, { height: 380, offsetTop: 40 })
    act(() => { screen.dispatchEvent(new Event('resize')) })
    expect(size()).toEqual(['40px', '380px'])
    Object.assign(screen, { scale: 2 })
    act(() => { screen.dispatchEvent(new Event('resize')) })
    expect(size()).toEqual(['', ''])
    Object.assign(screen, { scale: 1 })
    click(buttonNamed('Back to Recent'))
    expect(size()).toEqual(['', ''])
  })

  it('scrolls the line being typed back above the bar as the keyboard opens', () => {
    const screen = viewport()
    vi.stubGlobal('visualViewport', screen)
    renderApp()
    newNote('A')
    writeBody('<p>last line</p>')
    const scroller = $('.editor-pane .pane__body')
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ bottom: 300 } as DOMRect)
    vi.spyOn($('.editor__body p'), 'getBoundingClientRect').mockReturnValue({ bottom: 360 } as DOMRect)
    act(() => {
      $('.editor__body').focus()
      window.getSelection()!.collapse($('.editor__body p').firstChild, 4)
      Object.assign(screen, { height: 380 })
      screen.dispatchEvent(new Event('resize'))
    })
    expect(scroller.scrollTop).toBe(68)
  })

  it('leaves the page where it was scrolled to as the keyboard closes', () => {
    const screen = viewport()
    vi.stubGlobal('visualViewport', screen)
    renderApp()
    newNote('A')
    writeBody('<p>last line</p>')
    const scroller = $('.editor-pane .pane__body')
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ bottom: 300 } as DOMRect)
    vi.spyOn($('.editor__body p'), 'getBoundingClientRect').mockReturnValue({ bottom: 360 } as DOMRect)
    act(() => {
      $('.editor__body').focus()
      window.getSelection()!.collapse($('.editor__body p').firstChild, 4)
      Object.assign(screen, { height: 800 })
      screen.dispatchEvent(new Event('resize'))
    })
    expect(scroller.scrollTop).toBe(0)
  })

  it('measures the empty line at the caret, not the whole note', () => {
    const screen = viewport()
    vi.stubGlobal('visualViewport', screen)
    renderApp()
    newNote('A')
    writeBody('<br><p>much more</p>')
    const body = $('.editor__body')
    const scroller = $('.editor-pane .pane__body')
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ bottom: 300 } as DOMRect)
    vi.spyOn($('.editor__body br'), 'getBoundingClientRect').mockReturnValue({ bottom: 320 } as DOMRect)
    vi.spyOn(body, 'getBoundingClientRect').mockReturnValue({ bottom: 2000 } as DOMRect)
    act(() => {
      body.focus()
      window.getSelection()!.collapse(body, 0)
      Object.assign(screen, { height: 380 })
      screen.dispatchEvent(new Event('resize'))
    })
    expect(scroller.scrollTop).toBe(28)
  })
})

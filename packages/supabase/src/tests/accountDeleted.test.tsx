import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { AccountDeleted } from '../components/AccountDeleted'
import { deletedNotice, deletedUrl } from '../data/deleteAccount'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null

function render(kept: boolean) {
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(<AccountDeleted kept={kept} />))
  return host
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

describe('the address after a deletion', () => {
  it('reads back what the dialog sends', () => {
    expect(deletedNotice(new URL(deletedUrl(true)).search)).toEqual({ kept: false })
    expect(deletedNotice(new URL(deletedUrl(false)).search)).toEqual({ kept: true })
  })

  it('is not a deletion page without the flag', () => {
    expect(deletedNotice('')).toBeNull()
    expect(deletedNotice('?kept')).toBeNull()
  })
})

describe('the deleted page', () => {
  it('says what went, what other devices keep, and links home', () => {
    const page = render(false)
    expect(page.querySelector('h1')?.textContent).toBe('Your account has been deleted')
    expect(page.textContent).toContain('everything synced to it in Folio, Acta, Virtus and Merces are gone')
    expect(page.textContent).toContain('Your other devices keep their copies until they sign out.')
    expect(page.textContent).not.toContain('browser settings')
    const home = page.querySelector('a')
    expect(home?.textContent).toBe('Go to Essentia')
    expect(home?.getAttribute('href')).toBe('/')
    expect(document.title).toBe('Account deleted · Essentia')
  })

  it('tells how to clear what the browser kept', () => {
    expect(render(true).textContent).toContain('clear this site’s data in your browser settings')
  })
})

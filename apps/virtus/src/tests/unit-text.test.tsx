import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { UnitLine, UnitSentence } from '../components/common/UnitText'

const LONG = 'pages of the long history book that never ends'

function renderInto(element: ReactElement): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  act(() => createRoot(host).render(element))
  return host
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('unit text', () => {
  it('keeps the whole unit in the text and as a title, so a cut unit still reads in full', () => {
    const host = renderInto(<UnitLine figure="12" unit={LONG} />)
    const unit = host.querySelector('.unit-cut')!
    expect(unit.textContent).toBe(LONG)
    expect(unit.getAttribute('title')).toBe(LONG)
    expect(host.querySelector('.unit-line__figure')!.textContent).toBe('12')
  })

  it('places the unit inside a translated sentence without splitting its words', () => {
    const host = renderInto(<UnitSentence template="{unit} this week" unit="pages" />)
    expect(host.textContent).toBe('pages this week')
    expect(host.querySelector('.unit-cut')!.textContent).toBe('pages')
  })
})

import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PeriodNow } from '../components/Period'
import { weekTitle } from '../domain/weekTitle'

function rendered(node: ReactNode) {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(node)
  return host
}

/** The text with the thin spaces around the dash as plain ones. */
const words = (host: HTMLElement) => host.textContent?.replace(/\s+/g, ' ').trim()

describe('weekTitle', () => {
  it('names both months and both years across a year change', () => {
    expect(words(rendered(weekTitle('2026-12-28')))).toBe('28 Dec 2026 – 3 Jan 2027')
  })

  it('marks the year, so phones can hide it', () => {
    const title = rendered(weekTitle('2022-08-08'))
    title.querySelectorAll('.week-title__year').forEach((year) => year.remove())
    expect(words(title)).toBe('8 – 14 Aug')
  })
})

describe('PeriodNow', () => {
  it('keeps its place while hidden', () => {
    const button = rendered(<PeriodNow label="This week" hidden onClick={() => {}} compact />).querySelector('.period-now--compact')
    expect(button?.hasAttribute('hidden')).toBe(true)
  })
})

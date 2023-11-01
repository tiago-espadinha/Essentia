import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { OverviewFigure, StatStrip } from '../components/Overview'
import { TitleRow } from '../components/TitleRow'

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

describe('OverviewFigure', () => {
  it('reads as label, number and caption, with the meter hidden', () => {
    render(<OverviewFigure label="Today" value="4 of 6" caption="2 habits left" progress={4 / 6} />)
    expect(container.textContent).toBe('Today4 of 62 habits left')
    const meter = container.querySelector('.ui-overview__meter')!
    expect(meter.getAttribute('aria-hidden')).toBe('true')
    expect((meter.firstElementChild as HTMLElement).style.width).toMatch(/^66\.66/)
  })

  it('adds a one-line phone variant only when given a line', () => {
    render(<OverviewFigure label="Today" value="1" total="5" line="1/5 done today" progress={0.2} />)
    expect(container.querySelector('.ui-overview')!.classList.contains('ui-overview--line')).toBe(true)
    expect(container.querySelector('.ui-overview__line')!.textContent).toBe('1/5 done today')
    act(() => root.render(<OverviewFigure label="Today" value="1" />))
    expect(container.querySelector('.ui-overview__line')).toBeNull()
    expect(container.querySelector('.ui-overview--line')).toBeNull()
  })

  it('writes a total after the value as "/total" in its own muted span', () => {
    render(<OverviewFigure label="Today" value="3" total="6" />)
    expect(container.querySelector('.ui-overview__value')!.textContent).toBe('3/6')
    expect(container.querySelector('.ui-overview__total')!.textContent).toBe('/6')
  })

  it('clamps the meter and leaves it out without progress', () => {
    render(<OverviewFigure label="Spent" value="€1,240" progress={1.4} />)
    expect((container.querySelector('.ui-overview__meter > span') as HTMLElement).style.width).toBe('100%')
    render(<OverviewFigure label="Spent" value="€1,240" />)
    expect(container.querySelector('.ui-overview__meter')).toBeNull()
    expect(container.querySelector('.ui-overview__caption')).toBeNull()
  })
})

describe('StatStrip', () => {
  it('is a named group holding a description list that pairs each label with its figure', () => {
    render(<StatStrip label="This month" figures={[
      { label: 'Income', value: '€2,400' },
      { label: 'Spent', value: '€1,240', caption: 'of €1,800' },
    ]} />)
    const group = container.querySelector('[role="group"]')!
    expect(group.getAttribute('aria-label')).toBe('This month')
    const list = group.querySelector('dl')!
    expect([...list.querySelectorAll('dt')].map(term => term.textContent)).toEqual(['Income', 'Spent'])
    expect([...list.querySelectorAll('dd')].map(value => value.textContent)).toEqual(['€2,400', '€1,240', 'of €1,800'])
  })
})

describe('TitleRow', () => {
  it('names the view in the page heading, with its controls beside it', () => {
    render(<TitleRow title="June 2023"><button type="button">Previous month</button></TitleRow>)
    const heading = container.querySelector('h1')!
    expect(heading.textContent).toBe('June 2023')
    expect(heading.nextElementSibling?.querySelector('button')?.textContent).toBe('Previous month')
  })

  it('has no controls box without controls', () => {
    render(<TitleRow title="Today" />)
    expect(container.querySelector('.ui-title-row__controls')).toBeNull()
  })
})

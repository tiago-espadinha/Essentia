// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Checkbox } from '../components/Checkbox'
import { INK_MS } from '../hooks/useInk'

const box = () => document.querySelector<HTMLElement>('.ui-checkbox')!

function Row({ done, progress, name = 'a' }: { done: boolean; progress?: number; name?: string }) {
  return <Checkbox inkKey={name} aria-label="Done" checked={done} progress={progress} onChange={() => {}} />
}

describe('useInk', () => {
  let root: Root
  const render = (node: React.ReactNode) => act(() => root.render(node))

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.useFakeTimers()
    const host = document.body.appendChild(document.createElement('div'))
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('does not draw what is already ticked when it appears', () => {
    render(<Row done />)
    expect(box().dataset.ink).toBeUndefined()
  })

  it('draws on a tick, rubs out on an untick, and clears the mark', () => {
    render(<Row done={false} />)
    render(<Row done />)
    expect(box().dataset.ink).toBe('draw')
    act(() => vi.advanceTimersByTime(INK_MS))
    expect(box().dataset.ink).toBeUndefined()
    render(<Row done={false} />)
    expect(box().dataset.ink).toBe('erase')
  })

  it('still draws when the tick moves the row to another list', () => {
    render(<><ul key="todo"><Row done={false} /></ul></>)
    render(<><ol key="done"><Row done /></ol></>)
    expect(box().dataset.ink).toBe('draw')
  })

  it('shades from the share before without drawing the tick', () => {
    render(<Row done={false} progress={0.25} />)
    render(<Row done={false} progress={0.5} />)
    expect(box().dataset.ink).toBe('level')
    expect(box().style.getPropertyValue('--ink-from')).toBe('0.25')
  })

  it('does not draw when the same box shows something else', () => {
    render(<Row done={false} name="a" />)
    render(<Row done name="b" />)
    expect(box().dataset.ink).toBeUndefined()
  })

  it('stays still under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    render(<Row done={false} />)
    render(<Row done />)
    expect(box().dataset.ink).toBeUndefined()
  })
})

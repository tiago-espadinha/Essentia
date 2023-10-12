import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toast, Toasts, TOAST_MS } from '../components/common/Toasts'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLElement
let root: Root
const onAction = vi.fn()

function Host() {
  const [open, setOpen] = useState(true)
  return (
    <Toasts>
      {open && <Toast text="Deleted “Run”." actionLabel="Undo" onAction={onAction} onClose={() => setOpen(false)} />}
    </Toasts>
  )
}

const toast = () => container.querySelector('.toast')
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })

describe('Toast', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    onAction.mockClear()
    container = document.body.appendChild(document.createElement('div'))
    root = createRoot(container)
    act(() => root.render(<Host />))
  })
  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.useRealTimers()
  })

  it('sits in a polite live region that stays mounted, and closes after 5 s', () => {
    expect(container.querySelector('.toasts')?.getAttribute('role')).toBe('status')
    expect(toast()?.textContent).toContain('Deleted “Run”.')
    advance(TOAST_MS - 1)
    expect(toast()).not.toBeNull()
    advance(1)
    expect(toast()).toBeNull()
    expect(container.querySelector('.toasts')).not.toBeNull()
  })

  it('runs its action on click without taking focus on its own', () => {
    expect(container.contains(document.activeElement) && document.activeElement !== document.body).toBe(false)
    act(() => container.querySelector<HTMLButtonElement>('.bar-action')!.click())
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('waits while focus is inside and restarts the clock when it leaves', () => {
    const button = container.querySelector<HTMLButtonElement>('.bar-action')!
    act(() => button.focus())
    advance(TOAST_MS * 3)
    expect(toast()).not.toBeNull()
    act(() => button.blur())
    advance(TOAST_MS - 1)
    expect(toast()).not.toBeNull()
    advance(1)
    expect(toast()).toBeNull()
  })

  it('stays open while focused even after the pointer passes over and leaves', () => {
    act(() => container.querySelector<HTMLButtonElement>('.bar-action')!.focus())
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, relatedTarget: document.body })) })
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS * 2)
    expect(toast()).not.toBeNull()
  })

  it('waits while the pointer is over it', () => {
    // React derives enter and leave from over and out.
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS * 2)
    expect(toast()).not.toBeNull()
    act(() => { toast()!.dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body })) })
    advance(TOAST_MS)
    expect(toast()).toBeNull()
  })
})

import { useLayoutEffect, type RefObject } from 'react'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
/** Longer than any stroke; the mark is then removed, so a hidden element does not draw when it is shown later. */
export const INK_MS = 600

// The value each key had in the commit under way: cleanups run before the new effects,
// so an element that moves to another list, and mounts again there, still finds it.
const leaving = new Map<string, number>()
const timers = new WeakMap<Element, number>()

function mark(element: HTMLElement, from: number, to: number) {
  delete element.dataset.ink
  void element.offsetWidth // Restarts a stroke that is still being drawn.
  element.dataset.ink = to === 1 ? 'draw' : from === 1 ? 'erase' : 'level'
  element.style.setProperty('--ink-from', String(from))
  window.clearTimeout(timers.get(element))
  timers.set(element, window.setTimeout(() => {
    delete element.dataset.ink
    element.style.removeProperty('--ink-from')
  }, INK_MS))
}

/**
 * Marks the element while its pen stroke plays: data-ink is "draw" when the value reaches 1,
 * "erase" when it leaves 1 and "level" between parts of it; --ink-from is the value before.
 * Nothing plays when the element first appears. The key names what is drawn, not where, and
 * must change with it (a cell that shows another day is another drawing).
 */
export function useInk(ref: RefObject<HTMLElement | null>, key: string, value: number) {
  useLayoutEffect(() => {
    const from = leaving.get(key)
    if (ref.current && from !== undefined && from !== value && !window.matchMedia?.(REDUCED_MOTION).matches) {
      mark(ref.current, from, value)
    }
    return () => {
      leaving.set(key, value)
      queueMicrotask(() => leaving.delete(key))
    }
  }, [ref, key, value])
}

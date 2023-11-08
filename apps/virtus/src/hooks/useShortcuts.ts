import { createContext, useContext, useEffect, useEffectEvent, useRef } from 'react'
import { shortcutFor, shortcutOf, type ShortcutId } from '../domain/keys'

/** Whether single-key shortcuts are on, for the controls that name their key. */
export const ShortcutsOnContext = createContext(true)

/** The tooltip and `aria-keyshortcuts` of a control with a shortcut; none while shortcuts are off. */
export function keyHint(on: boolean, id: ShortcutId, name: string) {
  const { label, aria } = shortcutFor(id)
  return on ? { title: `${name} (${label})`, 'aria-keyshortcuts': aria } : {}
}

export function useKeyHint() {
  const on = useContext(ShortcutsOnContext)
  return (id: ShortcutId, name: string) => keyHint(on, id, name)
}

/** Listens for the single-key shortcuts on the whole page. `run` answers false when the shortcut has no use in the current view, which leaves the key to the browser. */
export function useShortcuts(on: boolean, run: (id: ShortcutId) => boolean) {
  // The key that last ran a shortcut, until it is released.
  const held = useRef<string | null>(null)

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    // Chrome's autofill sends keydowns that are plain events.
    if (!on || !(event instanceof KeyboardEvent)) return
    const shortcut = shortcutOf(event)
    if (shortcut && run(shortcut.id)) {
      event.preventDefault()
      held.current = event.code
    } else if (event.repeat && held.current === event.code) {
      // Still held after opening a dialog: it must not type into the dialog's field.
      event.preventDefault()
    }
  })

  useEffect(() => {
    const down = (event: KeyboardEvent) => onKeyDown(event)
    const up = (event: KeyboardEvent) => { if (event.code === held.current) held.current = null }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])
}

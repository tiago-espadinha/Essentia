import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { t } from '../../locale'

export const MORE_BUTTON_ID = 'more-button'

export interface MoreMenuItem {
  label: string
  onSelect: () => void
  danger?: boolean
  /** Makes the item a switch, ticked while on. */
  checked?: boolean
}

interface MoreMenuProps {
  items: MoreMenuItem[]
  /** The trigger's id; each menu on the page needs its own, with no spaces. */
  id?: string
  /** The trigger's name, which the menu takes too. */
  label?: string
  /** Its tooltip, when shorter than the name. */
  title?: string
  /** Placed against the screen, for a trigger inside a scrolling box that would cut the menu off. */
  floating?: boolean
}

/**
 * Actions that stay out of sight, such as the open note's or a folder's, as a
 * menu button: it opens on the first item (the last with ArrowUp), arrows and
 * Home/End move, Escape closes back to the trigger, and Tab, a click outside or
 * focus leaving it closes it where focus goes.
 */
export function MoreMenu({ items, id = MORE_BUTTON_ID, label = t('More actions'), title = label, floating = false }: MoreMenuProps) {
  const menuId = `${id}-menu`
  const [open, setOpen] = useState<'first' | 'last' | null>(null)
  const wrapper = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const entries = () => [...(wrapper.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])]

  useEffect(() => {
    if (!open) return
    const list = entries()
    list[open === 'first' ? 0 : list.length - 1]?.focus()
    function outside(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  // Below the trigger, or above it without room there; its right edge on the trigger's unless that leaves the screen.
  useLayoutEffect(() => {
    if (!open || !floating) return
    const menu = wrapper.current!.querySelector<HTMLElement>('[role="menu"]')!
    function place() {
      const from = trigger.current!.getBoundingClientRect()
      const { width, height } = menu.getBoundingClientRect()
      const below = from.bottom + 4
      menu.style.top = `${below + height > window.innerHeight ? from.top - 4 - height : below}px`
      menu.style.left = `${Math.max(8, from.right - width)}px`
    }
    place()
    window.addEventListener('resize', place)
    document.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', place, true)
    }
  }, [open, floating])

  function close() {
    setOpen(null)
    trigger.current?.focus()
  }

  function triggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    setOpen(event.key === 'ArrowDown' ? 'first' : 'last')
  }

  function menuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const list = entries()
    const index = list.indexOf(document.activeElement as HTMLButtonElement)
    const target = {
      ArrowDown: (index + 1) % list.length,
      ArrowUp: (index - 1 + list.length) % list.length,
      Home: 0,
      End: list.length - 1,
    }[event.key]
    if (target !== undefined) {
      event.preventDefault()
      list[target].focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      setOpen(null)
    }
  }

  return (
    <div className="more-menu" ref={wrapper}>
      <button
        ref={trigger}
        id={id}
        type="button"
        className="button-ghost more-menu__trigger"
        aria-label={label}
        title={title}
        aria-haspopup="menu"
        aria-expanded={open !== null}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close() : setOpen('first'))}
        onKeyDown={triggerKeyDown}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <circle cx="3.5" cy="8" r="1.25" />
          <circle cx="8" cy="8" r="1.25" />
          <circle cx="12.5" cy="8" r="1.25" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          className={floating ? 'more-menu__list more-menu__list--floating' : 'more-menu__list'}
          role="menu"
          aria-labelledby={id}
          onKeyDown={menuKeyDown}
          // Focus leaving by any other route (a screen reader, a script) closes it too.
          onBlur={(event) => {
            if (!wrapper.current?.contains(event.relatedTarget as Node | null)) setOpen(null)
          }}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
              aria-checked={item.checked}
              tabIndex={-1}
              className={item.danger ? 'more-menu__item more-menu__item--danger' : 'more-menu__item'}
              onClick={() => {
                // The action decides where focus goes next: a dialog, or the list after a delete.
                if (item.checked === undefined) setOpen(null)
                else close()
                item.onSelect()
              }}
            >
              {item.label}
              {item.checked && (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 8.5 6.5 12 13 4.5" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

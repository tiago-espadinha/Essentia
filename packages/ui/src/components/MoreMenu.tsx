import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import '../ui.css'
import { MoreIcon } from './icons'

interface MoreMenuProps {
  id: string
  /** The button's name, read by screen readers and shown as its tooltip. */
  label: string
  /** The list's accessible name. */
  menuLabel: string
  items: { label: string; danger?: boolean; onSelect: () => void }[]
}

const itemsIn = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')]

/** A ⋯ button opening a short list of actions (menu button pattern): arrows, Home and End move, Escape closes to the button. */
export function MoreMenu({ id, label, menuLabel, items }: MoreMenuProps) {
  const menuId = useId()
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    itemsIn(menu.current!)[0]?.focus()
    // A press outside closes the menu without moving focus.
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  function onMenuKey(event: KeyboardEvent) {
    const all = itemsIn(menu.current!)
    const at = all.indexOf(document.activeElement as HTMLElement)
    const moves: Record<string, number> = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }
    if (event.key in moves) {
      event.preventDefault()
      all[moves[event.key]!]!.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  return (
    <div className="ui-more-menu" ref={wrapper}>
      <button ref={button} id={id} type="button" className="ui-icon-button" title={label} aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}>
        <MoreIcon />
        <span className="visually-hidden">{label}</span>
      </button>
      {open && (
        <div ref={menu} id={menuId} className="ui-more-menu__list" role="menu" aria-label={menuLabel} onKeyDown={onMenuKey}>
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" tabIndex={-1}
              className={`ui-more-menu__item${item.danger ? ' ui-more-menu__item--danger' : ''}`}
              onClick={() => {
                // Edit hands focus to its dialog and back to the button, so the menu closes without taking it.
                setOpen(false)
                item.onSelect()
              }}>
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

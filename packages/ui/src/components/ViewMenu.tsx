import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import type { HeaderViews } from './AppHeader'
import { useInk } from '../hooks/useInk'
import { ChevronDownIcon } from './icons'
import '../ui.css'

/**
 * Phone view switcher (menu button pattern): the button shows the current view
 * with the accent underline; the menu lists every view with its hint. Arrow keys,
 * Home and End move, Escape closes and gives focus back to the button. An
 * optional action (the app's New …) closes the list after a rule.
 */
const itemsIn = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"], [role="menuitem"]')]

export function ViewMenu({ label, items, current, onSelect, action, menuId }: HeaderViews) {
  const id = useId()
  const [open, setOpen] = useState(false)
  // Which item takes focus when the menu opens: the current view, or the last one from ArrowUp.
  const start = useRef<'current' | 'last'>('current')
  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const currentLabel = items.find(item => item.id === current)?.label
  // Any change of view draws the line again.
  const underlined = useRef<HTMLSpanElement>(null)
  useInk(underlined, id, items.findIndex(item => item.id === current))

  useEffect(() => {
    if (!open) return
    const all = itemsIn(menu.current!)
    const first = start.current === 'last' ? all.at(-1) : all.find(item => item.getAttribute('aria-checked') === 'true')
    ;(first ?? all[0])?.focus()
    // A press outside closes the menu without moving focus.
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function show(from: 'current' | 'last') {
    start.current = from
    setOpen(true)
  }

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  function onButtonKey(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    show(event.key === 'ArrowUp' ? 'last' : 'current')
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
    <div className="ui-view-menu" ref={wrapper}>
      <button ref={button} id={menuId} type="button" className="ui-view-menu__button" aria-haspopup="menu" aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined} onClick={() => (open ? setOpen(false) : show('current'))} onKeyDown={onButtonKey}>
        <span ref={underlined} className="ui-view-menu__current">{currentLabel}</span>
        <span className="visually-hidden">, {label}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <div ref={menu} id={`${id}-menu`} className="ui-view-menu__list" role="menu" aria-label={label} onKeyDown={onMenuKey}>
          {items.map(item => (
            <button key={item.id} type="button" role="menuitemradio" aria-checked={item.id === current} tabIndex={-1}
              aria-describedby={item.hint ? `${id}-${item.id}-hint` : undefined} className="ui-view-menu__item"
              onClick={() => {
                onSelect(item.id)
                close()
              }}>
              <span className="ui-view-menu__name">{item.label}</span>
              {item.hint && <span id={`${id}-${item.id}-hint`} className="ui-view-menu__hint" aria-hidden="true">{item.hint}</span>}
            </button>
          ))}
          {action && (
            <>
              <div role="separator" className="ui-view-menu__rule" />
              <button type="button" role="menuitem" tabIndex={-1} className="ui-view-menu__item ui-view-menu__action"
                onClick={() => {
                  close()
                  action.onSelect()
                }}>
                <span className="ui-view-menu__name">{action.label}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

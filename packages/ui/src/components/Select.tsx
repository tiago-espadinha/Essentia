import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { placeTray, type Place } from '../domain/tray'
import { ChevronDownIcon } from './icons'
import '../ui.css'

export interface SelectOption<V extends string = string> {
  value: V
  label: string
  /** Language of the option's own text, such as a language's name in that language. */
  lang?: string
}

interface SelectProps<V extends string> {
  /** The trigger's id, so a `<label htmlFor>` still points at it. */
  id: string
  /** The label element's id: the trigger is named by the label and then the value. */
  labelledBy: string
  value: V
  options: readonly SelectOption<V>[]
  onChange: (value: V) => void
  /** Extra classes for the trigger, such as an app's field class. */
  className?: string
  describedBy?: string
  /** Where a dialog starts focus (`data-autofocus`). */
  autoFocus?: boolean
}

const TYPE_AHEAD_MS = 500

/**
 * A listbox button: the sketched field shows the value; the drawn tray lists the
 * options and marks the current one. Focus stays on the tray while the active
 * option moves (arrows, Home, End, type-ahead); Enter or Space picks, Escape
 * closes, and both give focus back to the trigger.
 */
export function Select<V extends string>({ id, labelledBy, value, options, onChange, className, describedBy, autoFocus }: SelectProps<V>) {
  const trayId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<Place>({})
  const wrapper = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const tray = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const selected = Math.max(0, options.findIndex(option => option.value === value))
  const current = options[selected]
  const optionId = (index: number) => `${trayId}-${index}`

  useLayoutEffect(() => {
    if (!open) return
    const measure = (event?: Event) => {
      const list = tray.current
      if (!list || !button.current || event?.target === list) return
      const view = { width: document.documentElement.clientWidth || window.innerWidth, height: window.innerHeight }
      // The full box: the options' height plus the drawn border.
      const height = list.scrollHeight + list.offsetHeight - list.clientHeight
      setPlace(placeTray(button.current.getBoundingClientRect(), { width: list.offsetWidth, height }, view))
    }
    measure()
    tray.current?.focus({ preventScroll: true })
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    // A press outside closes the tray without moving focus.
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  useEffect(() => {
    if (open) tray.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active])

  function show() {
    setActive(selected)
    setPlace({})
    typed.current = { text: '', at: 0 }
    setOpen(true)
  }

  function close() {
    setOpen(false)
    button.current?.focus()
  }

  function pick(index: number) {
    const option = options[index]
    if (option && option.value !== value) onChange(option.value)
    close()
  }

  /** Moves to the next option that starts with the typed text; a repeated letter cycles. */
  function typeAhead(key: string, now: number) {
    const text = now - typed.current.at > TYPE_AHEAD_MS ? key : typed.current.text + key
    typed.current = { text, at: now }
    const needle = [...text].every(char => char === text[0]) ? text[0]!.toLocaleLowerCase() : text.toLocaleLowerCase()
    const from = needle.length === 1 ? active + 1 : active
    for (let step = 0; step < options.length; step++) {
      const index = (from + step) % options.length
      if (options[index]!.label.toLocaleLowerCase().startsWith(needle)) return setActive(index)
    }
  }

  function onButtonKey(event: KeyboardEvent) {
    // Opening on keydown, and cancelling Space's keyup, stops Firefox's keyup click reopening the tray after a pick.
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key) || open) return
    event.preventDefault()
    show()
  }

  function onTrayKey(event: KeyboardEvent) {
    const last = options.length - 1
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
      PageDown: Math.min(active + 10, last),
      PageUp: Math.max(active - 10, 0),
    }
    const typing = event.timeStamp - typed.current.at <= TYPE_AHEAD_MS
    if (event.key in moves) {
      event.preventDefault()
      setActive(moves[event.key]!)
    } else if (event.key === 'Enter' || (event.key === ' ' && !typing)) {
      event.preventDefault()
      pick(active)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (event.key === 'Tab') {
      // Focus goes back to the trigger first, so Tab carries on from there.
      close()
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault()
      typeAhead(event.key, event.timeStamp)
    }
  }

  return (
    <div className="ui-listbox" ref={wrapper}>
      <button ref={button} id={id} type="button" className={['ui-listbox__button', className].filter(Boolean).join(' ')}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? trayId : undefined}
        aria-labelledby={`${labelledBy} ${id}-value`} aria-describedby={describedBy}
        data-autofocus={autoFocus ? '' : undefined}
        onClick={() => (open ? close() : show())} onKeyDown={onButtonKey}
        onKeyUp={(event) => event.key === ' ' && event.preventDefault()}>
        <span id={`${id}-value`} className="ui-listbox__value" lang={current?.lang}>{current?.label}</span>
        <ChevronDownIcon />
      </button>
      {open && (
        <ul ref={tray} id={trayId} role="listbox" className="ui-listbox__tray" tabIndex={-1} style={place}
          aria-labelledby={labelledBy} aria-activedescendant={optionId(active)} onKeyDown={onTrayKey}>
          {options.map((option, index) => (
            <li key={option.value} id={optionId(index)} role="option" aria-selected={option.value === value} lang={option.lang}
              className={index === active ? 'ui-listbox__option is-active' : 'ui-listbox__option'}
              onPointerMove={() => index !== active && setActive(index)} onClick={() => pick(index)}>
              <span className="ui-listbox__label">{option.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

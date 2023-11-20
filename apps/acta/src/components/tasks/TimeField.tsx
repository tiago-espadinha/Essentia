import { t } from '../../locale'
import type { RefObject } from 'react'

interface TimeFieldProps {
  id: string
  label: string
  inputRef: RefObject<HTMLInputElement | null>
  /** 'HH:MM' or ''. */
  value: string
  /** Set after a save was refused because the field holds a partial time. */
  invalid: boolean
  onChange: (time: string) => void
}

/** The time of day a task with a day is due, with its own way to clear it. */
export function TimeField({ id, label, inputRef, value, invalid, onChange }: TimeFieldProps) {
  const errorId = `${id}-error`

  // Resetting the element clears a partial entry, which React's '' cannot.
  function clear() {
    if (inputRef.current) inputRef.current.value = ''
    onChange('')
    inputRef.current?.focus()
  }

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="due-field__row">
        <input
          ref={inputRef}
          id={id}
          className="input due-field__input"
          type="time"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
        />
        {(value || invalid) && (
          <button type="button" className="button-ghost due-field__clear" onClick={clear}>
            {t('Clear time')}
          </button>
        )}
      </div>
      {invalid && (
        <p id={errorId} className="field-error" role="alert">
          {t('Enter a full time, or clear it.')}
        </p>
      )}
    </div>
  )
}

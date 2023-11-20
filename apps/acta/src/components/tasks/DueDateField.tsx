import { t } from '../../locale'
import type { RefObject } from 'react'
import { TimeField } from './TimeField'

interface DueDateFieldProps {
  id: string
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  /**
   * Set after a save was refused because the field holds a partial date. A
   * partly typed date leaves the value empty; only `validity.badInput` tells
   * it apart from no date, so forms check that before saving.
   */
  invalid: boolean
  onChange: (value: string) => void
  /** The time of day, 'HH:MM' or ''; a partial time is told apart the same way as a partial date. */
  time: string
  timeRef: RefObject<HTMLInputElement | null>
  timeInvalid: boolean
  onTimeChange: (time: string) => void
  /** Whether there is a day to hang a time on: one chosen, or the list's own (Today). */
  hasDay: boolean
}

/** Resetting the element clears a partial entry, which React's '' cannot. */
function reset(input: HTMLInputElement | null) {
  if (input) input.value = ''
}

export function DueDateField({
  id, inputRef, value, invalid, onChange, time, timeRef, timeInvalid, onTimeChange, hasDay,
}: DueDateFieldProps) {
  const errorId = `${id}-error`

  // Clearing the day clears its time too.
  function clear() {
    reset(inputRef.current)
    reset(timeRef.current)
    onChange('')
    onTimeChange('')
    inputRef.current?.focus()
  }

  return (
    <div className="due-field">
      <div className="field">
        <label className="label" htmlFor={id}>
          {t('Due date')}
        </label>
        <div className="due-field__row">
          <input
            ref={inputRef}
            id={id}
            className="input due-field__input"
            type="date"
            value={value}
            onChange={(event) => {
              onChange(event.target.value)
              // Emptied by the browser's own control, the day takes its time with it, as Clear date does.
              if (!event.target.value) onTimeChange('')
            }}
            aria-invalid={invalid}
            aria-describedby={invalid ? errorId : undefined}
          />
          {(value || invalid) && (
            <button type="button" className="button-ghost due-field__clear" onClick={clear}>
              {t('Clear date')}
            </button>
          )}
        </div>
        {invalid && (
          <p id={errorId} className="field-error" role="alert">
            {t('Enter a full date, or clear it.')}
          </p>
        )}
      </div>
      {hasDay && (
        <TimeField
          id={`${id}-time`}
          label={t('Time')}
          inputRef={timeRef}
          value={time}
          invalid={timeInvalid}
          onChange={onTimeChange}
        />
      )}
    </div>
  )
}

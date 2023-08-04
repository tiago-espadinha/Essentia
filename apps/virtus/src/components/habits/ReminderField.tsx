import { useRef } from 'react'
import { t } from '../../locale'
import { notifyAccess } from '../../data/notify'

interface ReminderFieldProps {
  id: string
  /** 'HH:MM' or ''. */
  value: string
  /** The field holds a partly typed time, which leaves its value ''. */
  partial: boolean
  error?: string
  onChange: (value: string, partial: boolean) => void
}

/** Why this browser will not show a reminder, or null when it can (or has not been asked yet). */
function accessNote(): string | null {
  switch (notifyAccess()) {
    case 'denied':
      return t('Notifications are blocked for Virtus. Allow them in your browser’s site settings to get reminders.')
    case 'unsupported':
      return t('This browser can’t show notifications, so reminders won’t appear here.')
    default:
      return null
  }
}

/** Remind me: a time of day, with what a reminder needs to show. */
export function ReminderField({ id, value, partial, error, onChange }: ReminderFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const note = value ? accessNote() : null
  const describedBy = [`${id}-hint`, note && `${id}-access`, error && `${id}-error`].filter(Boolean).join(' ')

  // Resetting the element clears a partial entry, which React's '' cannot.
  function clear() {
    if (inputRef.current) inputRef.current.value = ''
    onChange('', false)
    inputRef.current?.focus()
  }

  return (
    <div className="field">
      <label className="label" htmlFor={id}>{t('Remind me')}</label>
      <div className="reminder-field__row">
        <input
          ref={inputRef}
          id={id}
          className="input"
          type="time"
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={describedBy}
          onChange={(event) => onChange(event.target.value, event.target.validity.badInput)}
          onBlur={(event) => onChange(event.target.value, event.target.validity.badInput)}
        />
        {(value || partial) && (
          <button type="button" className="button-ghost reminder-field__clear" onClick={clear}>
            {t('Clear time')}
          </button>
        )}
      </div>
      <p id={`${id}-hint`} className="field-hint">{t('Works only while Virtus is open in a tab.')}</p>
      {note && <p id={`${id}-access`} className="field-hint">{note}</p>}
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

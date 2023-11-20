import { useState, type RefObject } from 'react'
import { Chip, formatDate } from '@essentia/ui'
import { t } from '../../locale'
import { addDays, comingWeekday } from '../../domain/tasks'

interface DuePickerProps {
  id: string
  today: string
  /** ISO day or ''. */
  value: string
  inputRef: RefObject<HTMLInputElement | null>
  /** Set after a save was refused because the date field holds a partial date. */
  invalid: boolean
  /** `partial` marks a date still being typed, which reads as '' like no date. */
  onChange: (due: string, partial?: boolean) => void
}

/** A weekday's name as a button label: Portuguese writes it in lowercase mid-sentence only. */
function weekdayName(day: string): string {
  const name = formatDate(new Date(`${day}T12:00:00`), { weekday: 'long' })
  return name.charAt(0).toLocaleUpperCase() + name.slice(1)
}

/** The due day as one pressed choice; any other day is typed or picked in the date field. */
export function DuePicker({ id, today, value, inputRef, invalid, onChange }: DuePickerProps) {
  const [picking, setPicking] = useState(false)
  const tomorrow = addDays(today, 1)
  const weekday = comingWeekday(today)
  const choices = [
    { due: today, label: t('Today') },
    { due: tomorrow, label: t('Tomorrow') },
    { due: weekday, label: weekdayName(weekday) },
    { due: '', label: t('No date') },
  ]
  // A day with no button of its own shows in the field, which then stays while it is
  // edited, even through a day that has one.
  if (!picking && !choices.some((choice) => choice.due === value)) setPicking(true)
  const errorId = `${id}-error`

  return (
    <fieldset className="choices">
      <legend className="label">{t('Due')}</legend>
      <div className="choices__due">
        {choices.map((choice) => (
          <Chip
            key={choice.due}
            pressed={!picking && choice.due === value}
            onClick={() => {
              setPicking(false)
              onChange(choice.due)
            }}
          >
            {choice.label}
          </Chip>
        ))}
        <Chip pressed={picking} onClick={() => setPicking(true)}>
          {t('Pick a day')}
        </Chip>
      </div>
      {picking && (
        <input
          ref={inputRef}
          id={id}
          className="input"
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value, event.target.validity.badInput)}
          aria-label={t('Due date')}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
        />
      )}
      {picking && invalid && (
        <p id={errorId} className="field-error" role="alert">
          {t('Enter a full date, or clear it.')}
        </p>
      )}
    </fieldset>
  )
}

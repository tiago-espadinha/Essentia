import { Button, CloseIcon, Dialog, formatNumber, TickIcon } from '@essentia/ui'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { MAX_AMOUNT, parseDayAmount, typedAmount, type Habit } from '../../domain/habits'
import { t } from '../../locale'

interface AmountDialogProps {
  habit: Habit
  /** The day's amount, 0 for none. */
  saved: number
  /** The field's label: the unit and the day. */
  label: ReactNode
  /** The control that opened it, which gets focus back. */
  returnFocusId: string
  /** Sets the day's amount (0 clears it); not called when it did not change. */
  onLog: (value: number) => void
  onClose: () => void
}

/**
 * Sets one day's amount, in the middle of the page: the tick or Enter saves; the cross,
 * Escape or the backdrop cancels; an empty field clears the day. A number that cannot be
 * read says so and keeps the dialog open.
 */
export function AmountDialog({ habit, saved, label, returnFocusId, onLog, onClose }: AmountDialogProps) {
  const [draft, setDraft] = useState(saved > 0 ? typedAmount(saved) : '')
  const [invalid, setInvalid] = useState(false)
  const ids = useId()
  const [titleId, formId, fieldId, errorId] = [`${ids}title`, `${ids}form`, `${ids}field`, `${ids}error`]

  function save(event: FormEvent) {
    event.preventDefault()
    const value = parseDayAmount(draft)
    if (value === null) {
      setInvalid(true)
      return
    }
    onClose()
    if (value !== saved) onLog(value)
  }

  return (
    <Dialog title={habit.name} titleId={titleId} returnFocusId={returnFocusId} onClose={onClose} centred
      footer={(
        <>
          <Button className="amount-dialog__button" title={t('Cancel')} onClick={onClose}>
            <CloseIcon />
            <span className="visually-hidden">{t('Cancel')}</span>
          </Button>
          <Button variant="primary" className="amount-dialog__button" title={t('Save')} type="submit" form={formId}>
            <TickIcon />
            <span className="visually-hidden">{t('Save')}</span>
          </Button>
        </>
      )}>
      <form id={formId} className="field" noValidate onSubmit={save}>
        <label className="label" htmlFor={fieldId}>{label}</label>
        <input id={fieldId} className="input" value={draft} inputMode="decimal" autoComplete="off"
          aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setDraft(event.target.value)
            setInvalid(false)
          }} />
        {invalid && (
          <p id={errorId} className="field-error" role="alert">
            {t('Use a number from {min} to {max}.', { min: formatNumber(0.01), max: formatNumber(MAX_AMOUNT) })}
          </p>
        )}
      </form>
    </Dialog>
  )
}

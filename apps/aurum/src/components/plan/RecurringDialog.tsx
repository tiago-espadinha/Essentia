import { t } from '../../locale'
import { Button, Dialog } from '@essentia/ui'
import { useEffect, useState, type FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { Field } from '../common/Field'
import { suggestionsFor } from '../../domain/categories'
import { invalid } from '../../domain/forms'
import {
  FREQUENCIES,
  FREQUENCY_LABELS,
  nextOnWeekday,
  occurrence,
  weekdayOf,
  WEEKDAYS,
  type Frequency,
  type RecurringFields,
  type Weekday,
} from '../../domain/recurring'
import { readForm, type FormErrors, type TransactionForm } from '../../domain/transactionForm'
import { isDay, LIMITS, longDate, shortDate, todayKey, weekdayName } from '../../domain/transactions'

type RecurringForm = TransactionForm & { frequency: Frequency; weekday: Weekday }

const blank = (): RecurringForm => ({
  description: '',
  amount: '',
  type: 'expense',
  category: '',
  date: todayKey(),
  frequency: 'monthly',
  weekday: weekdayOf(todayKey()),
})

const MISMATCH = '{date} is a {actual}, not a {weekday}.'

/** The first few days a weekly item posts, worked out as the server works them out. */
const PREVIEW = 3

interface RecurringDialogProps {
  /** The account's own categories, suggested after the built-in ones. */
  categories: string[]
  returnFocusId: string
  onAdd: (fields: RecurringFields) => void
  onClose: () => void
}

export function RecurringDialog({ categories, returnFocusId, onAdd, onClose }: RecurringDialogProps) {
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState<FormErrors>({})
  const today = todayKey()
  const earliest = occurrence(today, 'yearly', -1)
  const weekly = form.frequency === 'weekly'
  // A weekly first day must fall on the chosen weekday: a mismatch is refused, with the next matching day offered.
  const matches = weekly && isDay(form.date) && weekdayOf(form.date) === form.weekday
  const fix = weekly && isDay(form.date) && !matches ? nextOnWeekday(form.date, form.weekday) : null

  // Runs after the Dialog's own focus, which lands on the checked type: the description is where the form starts.
  useEffect(() => {
    document.getElementById('recurring-description')?.focus()
  }, [])

  function change(changes: Partial<RecurringForm>) {
    setForm({ ...form, ...changes })
    const cleared = { ...errors, ...Object.fromEntries(Object.keys(changes).map((key) => [key, undefined])) }
    // A new weekday or frequency settles a weekday mismatch, whatever comes of it on the next submit.
    if (cleared.date === MISMATCH && ('weekday' in changes || 'frequency' in changes)) cleared.date = undefined
    setErrors(cleared)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = readForm(form)
    // Catching up goes back to the first day; a mistyped year would post decades of items.
    const errors: FormErrors = { ...result.errors }
    if (!errors.date && form.date < earliest) errors.date = 'Choose a day from {date}, {year} on.'
    else if (!errors.date && weekly && !matches) errors.date = MISMATCH
    if (result.errors || errors.date) {
      setErrors(errors)
      const first = (['description', 'amount', 'category', 'date'] as const).find((key) => errors[key])
      document.getElementById(`recurring-${first}`)?.focus()
      return
    }
    const { date, ...fields } = result.fields
    onAdd({ ...fields, frequency: form.frequency, startOn: date })
  }

  function applyFix(day: string) {
    // Render first, so focus lands on the field already described by its preview, not the old error.
    flushSync(() => change({ date: day }))
    document.getElementById('recurring-date')?.focus()
  }

  return (
    <Dialog
      title={t('Add a recurring item')}
      titleId="recurring-dialog-title"
      returnFocusId={returnFocusId}
      onClose={onClose}
      footer={<>
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="primary" type="submit" form="recurring-form">{t('Add recurring item')}</Button>
      </>}
    >
      <form id="recurring-form" className="dialog__body transaction-form recurring-form" onSubmit={submit} noValidate>
        <fieldset className="field">
          <legend className="visually-hidden">{t('Type')}</legend>
          <div className="segmented segmented--tabs">
            {(['expense', 'income'] as const).map((type) => (
              <label key={type} className="segmented__option">
                <input type="radio" name="recurring-type" value={type} checked={form.type === type} onChange={() => change({ type })} />
                <span>{t(type === 'expense' ? 'Expense' : 'Income')}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field-row">
          <Field id="recurring-description" label={t('Description')} error={errors.description}>
            <input
              id="recurring-description"
              className="input"
              value={form.description}
              maxLength={LIMITS.description}
              autoComplete="off"
              onChange={(event) => change({ description: event.target.value })}
              {...invalid('recurring-description', errors.description)}
            />
          </Field>
          <Field id="recurring-amount" label={t('Amount (€)')} error={errors.amount}>
            <input
              id="recurring-amount"
              className="input"
              inputMode="decimal"
              value={form.amount}
              autoComplete="off"
              onChange={(event) => change({ amount: event.target.value })}
              {...invalid('recurring-amount', errors.amount)}
            />
          </Field>
        </div>
        <Field id="recurring-category" label={t('Category')} error={errors.category}>
          <input
            id="recurring-category"
            className="input"
            list="recurring-categories"
            value={form.category}
            maxLength={LIMITS.category}
            autoComplete="off"
            onChange={(event) => change({ category: event.target.value })}
            {...invalid('recurring-category', errors.category)}
          />
          <datalist id="recurring-categories">
            {suggestionsFor(form.type, categories).map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </Field>
        <fieldset className="field">
          <legend className="label">{t('Repeats')}</legend>
          <div className="segmented segmented--tabs">
            {FREQUENCIES.map((frequency) => (
              <label key={frequency} className="segmented__option">
                <input
                  type="radio"
                  name="recurring-frequency"
                  value={frequency}
                  checked={form.frequency === frequency}
                  // Turning weekly starts from the weekday of the day already chosen.
                  onChange={() => change({ frequency, weekday: frequency === 'weekly' && isDay(form.date) ? weekdayOf(form.date) : form.weekday })}
                />
                <span>{t(FREQUENCY_LABELS[frequency])}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {weekly && (
          <fieldset className="field">
            <legend className="label">{t('Day of the week')}</legend>
            <div className="weekday-picker">
              {WEEKDAYS.map((weekday) => (
                <label key={weekday} className="weekday-picker__day">
                  <input
                    type="radio"
                    name="recurring-weekday"
                    value={weekday}
                    checked={form.weekday === weekday}
                    aria-label={weekdayName(weekday)}
                    onChange={() => change({ weekday })}
                  />
                  <span aria-hidden="true">{weekdayName(weekday).slice(0, 3)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <Field
          id="recurring-date"
          label={t(weekly ? 'First payment' : 'First on')}
          error={
            errors.date &&
            t(errors.date, {
              date: errors.date === MISMATCH ? shortDate(form.date) : shortDate(earliest),
              year: earliest.slice(0, 4),
              actual: isDay(form.date) ? weekdayName(weekdayOf(form.date)) : '',
              weekday: weekdayName(form.weekday),
            })
          }
        >
          <input
            id="recurring-date"
            className="input"
            type="date"
            value={form.date}
            onChange={(event) => change({ date: event.target.value })}
            {...invalid('recurring-date', errors.date, matches ? 'recurring-schedule' : undefined)}
          />
        </Field>
        {errors.date === MISMATCH && fix && (
          <button type="button" className="recurring-form__fix" onClick={() => applyFix(fix)}>
            {t('Use {date}', { date: longDate(fix) })}
          </button>
        )}
        {matches && !errors.date && (
          <p id="recurring-schedule" className="recurring-form__hint">
            {t('Posts on {dates}, then every {weekday}.', {
              dates: Array.from({ length: PREVIEW }, (_, n) => shortDate(occurrence(form.date, 'weekly', n))).join(', '),
              weekday: weekdayName(form.weekday),
            })}
          </p>
        )}
      </form>
    </Dialog>
  )
}

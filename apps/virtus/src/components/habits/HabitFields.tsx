import { useState } from 'react'
import { Checkbox, Select } from '@essentia/ui'
import { t } from '../../locale'
import { timerUnitOf, WEEK, WEEKDAY_NAMES, type Weekday } from '../../domain/habits'
import { UNIT_LIMIT, type FormErrors, type HabitForm, type Repeat } from '../../domain/habitForm'
import { LIMITS } from '../../data/sync'
import { ReminderField } from './ReminderField'

const REPEATS: [Repeat, string][] = [
  ['every_day', 'Every day'],
  ['some', 'On chosen days'],
  ['times_week', 'A number of times a week'],
  ['every_few', 'Every few days'],
  ['amount_week', 'A weekly amount'],
  ['monthly', 'Monthly'],
]


/** Fixed text, so it can be translated. */
const TARGET_REFUSED = 'Use up to 6 digits and 2 decimals.'

interface HabitFieldsProps {
  /** Prefixes the field ids, so the add form and the edit dialog can coexist. */
  idPrefix: string
  form: HabitForm
  errors: FormErrors
  categories: string[]
  onChange: (form: HabitForm) => void
}

/** Category, schedule and tracking settings, shared by the add options and the edit dialog. */
export function HabitFields({ idPrefix, form, errors, categories, onChange }: HabitFieldsProps) {
  const id = (name: string) => `${idPrefix}-${name}`
  // Translated here, not once at load, so a language change shows.
  const repeatOptions = REPEATS.map(([value, label]) => ({ value, label: t(label) }))
  const kindOptions = [
    { value: 'check', label: t('Done or not') },
    { value: 'amount', label: t('An amount') },
  ]
  const monthlyOptions: { value: 'times' | 'day'; label: string }[] = [
    { value: 'times', label: t('A number of times') },
    { value: 'day', label: t('On one day') },
  ]
  const set = (patch: Partial<HabitForm>) => onChange({ ...form, ...patch })

  // A key the amount cannot hold is refused and said so, rather than left to a later submit.
  const [targetRefused, setTargetRefused] = useState(false)
  function setTarget(target: string) {
    const fits = target === '' || /^\d{0,6}([.,]\d{0,2})?$/.test(target)
    setTargetRefused(!fits)
    if (fits) set({ target })
  }

  function toggleDay(day: Weekday) {
    set({ days: form.days.includes(day) ? form.days.filter((value) => value !== day) : [...form.days, day] })
  }

  return (
    <div className="fields">
      <div className="field-row">
        <div className="field">
          <label className="label" htmlFor={id('category')}>{t("Category")}</label>
          <input
            id={id('category')}
            className="input"
            list={id('categories')}
            value={form.category}
            maxLength={LIMITS.category}
            onChange={(event) => set({ category: event.target.value })}
            placeholder={t("General")}
            autoComplete="off"
          />
          <datalist id={id('categories')}>
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>
        <TextField
          id={id('tags')}
          label={t("Tags")}
          value={form.tags}
          placeholder={t("morning, focus")}
          error={errors.tags && t(errors.tags)}
          onChange={(tags) => set({ tags })}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label className="label" id={id('schedule-label')} htmlFor={id('schedule')}>{t("Repeats")}</label>
          <Select
            id={id('schedule')}
            labelledBy={id('schedule-label')}
            className="input"
            value={form.repeat}
            describedBy={errors.repeat ? id('schedule-error') : undefined}
            options={repeatOptions}
            // A weekly amount is a total of the unit, so picking it switches to An amount.
            onChange={(repeat) => set(repeat === 'amount_week' ? { repeat, numeric: true } : { repeat })}
          />
          {errors.repeat && (
            <p id={id('schedule-error')} className="field-error" role="alert">
              {t(errors.repeat)}
            </p>
          )}
        </div>
        <div className="field">
          <label className="label" id={id('kind-label')} htmlFor={id('kind')}>{t("Log as")}</label>
          <Select
            id={id('kind')}
            labelledBy={id('kind-label')}
            className="input"
            value={form.numeric ? 'amount' : 'check'}
            options={kindOptions}
            onChange={(kind) => set({ numeric: kind === 'amount' })}
          />
        </div>
      </div>

      {form.repeat === 'some' && (
        <fieldset className="field">
          <legend className="label">{t("Days")}</legend>
          <div className="days" aria-describedby={errors.days ? id('days-error') : undefined}>
            {WEEK.map((day) => (
              <button
                key={day}
                type="button"
                className="days__day"
                aria-pressed={form.days.includes(day)}
                aria-label={t(WEEKDAY_NAMES[day])}
                onClick={() => toggleDay(day)}
              >
                {t(WEEKDAY_NAMES[day].slice(0, 3)).slice(0, 2)}
              </button>
            ))}
          </div>
          {errors.days && (
            <p id={id('days-error')} className="field-error" role="alert">
              {t(errors.days)}
            </p>
          )}
        </fieldset>
      )}

      {form.repeat === 'times_week' && (
        <TextField
          id={id('times')}
          label={t('Times a week')}
          value={form.timesWeek}
          inputMode="numeric"
          error={errors.times && t(errors.times)}
          onChange={(timesWeek) => set({ timesWeek })}
        />
      )}

      {form.repeat === 'every_few' && (
        <div className="field-row">
          <TextField
            id={id('every')}
            label={t('Every how many days')}
            value={form.every}
            inputMode="numeric"
            error={errors.every && t(errors.every)}
            onChange={(every) => set({ every })}
          />
          <TextField
            id={id('from')}
            label={t('Starting on')}
            type="date"
            value={form.from}
            error={errors.from && t(errors.from)}
            onChange={(from) => set({ from })}
          />
        </div>
      )}

      {form.repeat === 'monthly' && (
        <div className="field-row">
          <div className="field">
            <label className="label" id={id('monthly-label')} htmlFor={id('monthly')}>{t('Each month')}</label>
            <Select
              id={id('monthly')}
              labelledBy={id('monthly-label')}
              className="input"
              value={form.monthly}
              options={monthlyOptions}
              onChange={(monthly) => set({ monthly })}
            />
          </div>
          {form.monthly === 'times' ? (
            <TextField
              id={id('month-count')}
              label={t('Times a month')}
              value={form.timesMonth}
              inputMode="numeric"
              error={errors.month && t(errors.month)}
              onChange={(timesMonth) => set({ timesMonth })}
            />
          ) : (
            <TextField
              id={id('month-count')}
              label={t('Day of the month')}
              value={form.monthDay}
              inputMode="numeric"
              error={errors.month && t(errors.month)}
              onChange={(monthDay) => set({ monthDay })}
            />
          )}
        </div>
      )}

      {form.numeric && (
        <div className="field-row">
          <TextField
            id={id('unit')}
            label={t("Unit")}
            value={form.unit}
            placeholder={t("pages, minutes…")}
            maxLength={UNIT_LIMIT}
            error={errors.unit && t(errors.unit)}
            onChange={(unit) => set({ unit })}
          />
          <TextField
            id={id('target')}
            label={t('Target')}
            value={form.target}
            placeholder={form.repeat === 'amount_week' ? undefined : t('Optional')}
            inputMode="decimal"
            error={targetRefused ? t(TARGET_REFUSED) : errors.target && t(errors.target)}
            onChange={setTarget}
          />
        </div>
      )}
      <ReminderField
        id={id('remind')}
        value={form.remindAt}
        partial={form.remindPartial}
        error={errors.remind && t(errors.remind)}
        onChange={(remindAt, remindPartial) => set({ remindAt, remindPartial })}
      />
      <div className="field-check">
        <Checkbox inline id={id('ask-note')} checked={form.askNote} onChange={(event) => set({ askNote: event.target.checked })} />
        <label htmlFor={id('ask-note')}>{t('Ask for a note when I check in')}</label>
      </div>
      {/* Only an amount in minutes or hours can be timed. */}
      {form.numeric && timerUnitOf(form.unit) && (
        <div className="field-check">
          <Checkbox inline id={id('show-timer')} checked={form.showTimer} onChange={(event) => set({ showTimer: event.target.checked })} />
          <label htmlFor={id('show-timer')}>{t('Show a timer')}</label>
        </div>
      )}
    </div>
  )
}

interface TextFieldProps {
  id: string
  label: string
  value: string
  placeholder?: string
  type?: 'date'
  inputMode?: 'decimal' | 'numeric'
  maxLength?: number
  hint?: string
  error?: string
  onChange: (value: string) => void
}

function TextField({ id, label, value, placeholder, type, inputMode, maxLength, hint, error, onChange }: TextFieldProps) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

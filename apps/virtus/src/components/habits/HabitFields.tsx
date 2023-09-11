import { Checkbox, SelectBox } from '@essentia/ui'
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
  const set = (patch: Partial<HabitForm>) => onChange({ ...form, ...patch })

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
          hint={t("Separate tags with commas or spaces.")}
          error={errors.tags && t(errors.tags)}
          onChange={(tags) => set({ tags })}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label className="label" htmlFor={id('schedule')}>{t("Repeats")}</label>
          <SelectBox>
            <select
              id={id('schedule')}
              className="input"
              value={form.repeat}
              aria-invalid={errors.repeat !== undefined}
              aria-describedby={errors.repeat ? id('schedule-error') : undefined}
              // A weekly amount is a total of the unit, so picking it switches to An amount.
              onChange={(event) => {
                const repeat = event.target.value as Repeat
                set(repeat === 'amount_week' ? { repeat, numeric: true } : { repeat })
              }}
            >
              {REPEATS.map(([value, label]) => (
                <option key={value} value={value}>{t(label)}</option>
              ))}
            </select>
          </SelectBox>
          {errors.repeat && (
            <p id={id('schedule-error')} className="field-error" role="alert">
              {t(errors.repeat)}
            </p>
          )}
        </div>
        <div className="field">
          <label className="label" htmlFor={id('kind')}>{t("Log as")}</label>
          <SelectBox>
            <select
              id={id('kind')}
              className="input"
              value={form.numeric ? 'amount' : 'check'}
              onChange={(event) => set({ numeric: event.target.value === 'amount' })}
            >
              <option value="check">{t("Done or not")}</option>
              <option value="amount">{t("An amount")}</option>
            </select>
          </SelectBox>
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
          hint={t('Up to 6, on any days. For 7, choose Every day.')}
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
            hint={t('Empty starts today.')}
            error={errors.from && t(errors.from)}
            onChange={(from) => set({ from })}
          />
        </div>
      )}

      {form.repeat === 'monthly' && (
        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor={id('monthly')}>{t('Each month')}</label>
            <SelectBox>
              <select
                id={id('monthly')}
                className="input"
                value={form.monthly}
                onChange={(event) => set({ monthly: event.target.value === 'day' ? 'day' : 'times' })}
              >
                <option value="times">{t('A number of times')}</option>
                <option value="day">{t('On one day')}</option>
              </select>
            </SelectBox>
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
              hint={t('The last day in a shorter month.')}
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
            label={form.repeat === 'amount_week' ? t('Weekly goal') : t('Daily target')}
            value={form.target}
            placeholder={form.repeat === 'amount_week' ? undefined : t('Optional')}
            inputMode="decimal"
            hint={t('Up to 2 decimals, with a point or a comma.')}
            error={errors.target && t(errors.target)}
            onChange={(target) => set({ target })}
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

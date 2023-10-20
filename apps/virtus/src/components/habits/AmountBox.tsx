import { CheckButton, formatNumber } from '@essentia/ui'
import { useId, useRef, useState, type FocusEvent, type FormEvent, type KeyboardEvent } from 'react'
import { controlId, dailyTarget, formatAmountShort, isDone, MAX_AMOUNT, parseDayAmount, typedAmount, type Habit } from '../../domain/habits'
import { t } from '../../locale'
import { isLong } from '../common/cellText'
import { UnitSentence } from '../common/UnitText'

interface AmountBoxProps {
  habit: Habit
  today: string
  /** The box's name: the habit, today's amount and how it stands against the goal. */
  label: string
  /** Sets today's amount (0 clears it); the caller moves focus afterwards. */
  onLog: (value: number) => void
}

/**
 * An amount habit's box on Today: the drawn box (tick at the goal, hatching for part of it)
 * opens a small field under it that sets today's amount. Enter saves, Escape or leaving
 * the field cancels, an empty field clears the day. On phones the logged amount is written
 * in the box in place of the tick.
 */
export function AmountBox({ habit, today, label, onLog }: AmountBoxProps) {
  const saved = habit.log[today] ?? 0
  const target = dailyTarget(habit)
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const box = useRef<HTMLButtonElement>(null)
  const ids = useId()
  const [fieldId, errorId, popId] = [`${ids}field`, `${ids}error`, `${ids}pop`]
  const open = draft !== null
  const figure = saved > 0 ? formatAmountShort(saved) : null

  function close(refocus: boolean) {
    setDraft(null)
    setInvalid(false)
    if (refocus) box.current?.focus()
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const value = parseDayAmount(draft ?? '')
    if (value === null) {
      setInvalid(true)
      return
    }
    close(value === saved)
    if (value !== saved) onLog(value)
  }

  function key(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    close(true)
  }

  // Leaving the field cancels; the box keeps focus off itself while open, so its own click closes it.
  function leave(event: FocusEvent) {
    const next = event.relatedTarget as Node | null
    if (next && event.currentTarget.contains(next)) return
    close(false)
  }

  return (
    <span className="amount-box">
      <CheckButton ref={box} id={controlId(habit)} className="habit__check" checked={isDone(habit, today)}
        progress={target ? saved / target : 0} aria-label={label} aria-haspopup="dialog" aria-expanded={open}
        aria-controls={open ? popId : undefined} onPointerDown={(event) => open && event.preventDefault()} onClick={() => (open ? close(true) : setDraft(saved > 0 ? typedAmount(saved) : ''))} />
      {figure && <span className="amount-box__figure" data-long={isLong(figure) || undefined} aria-hidden="true">{figure}</span>}
      {open && (
        <form id={popId} role="dialog" aria-label={habit.name} className="amount-pop" tabIndex={-1} noValidate onSubmit={save} onKeyDown={key} onBlur={leave}>
          <label className="label" htmlFor={fieldId}><UnitSentence template="{unit} today" unit={habit.unit} /></label>
          <input id={fieldId} className="input amount-pop__input" value={draft} inputMode="decimal" autoComplete="off" autoFocus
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
      )}
    </span>
  )
}

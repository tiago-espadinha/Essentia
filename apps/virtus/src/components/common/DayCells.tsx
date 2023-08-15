import { formatNumber } from '@essentia/ui'
import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { dailyTarget, MAX_AMOUNT, parseAmount, type Habit } from '../../domain/habits'
import type { WeekCell } from '../../domain/week'
import { t } from '../../locale'
import { stateClass } from './cellText'

// One habit on one day, as Week edits it: a yes/no cell toggles, an amount cell is typed in place.

/** The hand-drawn tick of a done yes/no day. */
export function Tick({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10.6C5.4 11.7 6.6 13.1 7.6 15C9.8 10.4 12.6 6.6 17.2 3.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** An amount as it is typed back: no grouping, so parseAmount reads it again. */
const typed = (value: number) => formatNumber(value, { useGrouping: false, maximumFractionDigits: 2 })

interface AmountCellProps {
  habit: Habit
  cell: WeekCell
  label: string
  invalid: boolean
  /** The message that names a bad entry. */
  errorId: string
  onLog: (value: number) => void
  onInvalid: (invalid: boolean) => void
}

/** Typed in place: Enter or leaving the cell saves, Escape puts the saved amount back, empty clears the day. */
export function AmountCell({ habit, cell, label, invalid, errorId, onLog, onInvalid }: AmountCellProps) {
  const saved = habit.log[cell.day] ?? 0
  const [draft, setDraft] = useState<string | null>(null)
  const target = dailyTarget(habit)
  const share = target === null ? 0 : Math.min(saved / target, 1)

  function save() {
    if (draft === null) return
    setDraft(null)
    const text = draft.trim()
    const value = text === '' ? 0 : parseAmount(text)
    onInvalid(value === null)
    if (value !== null && value !== saved) onLog(value)
  }

  function key(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') save()
    if (event.key === 'Escape' && draft !== null) {
      event.stopPropagation()
      setDraft(null)
      onInvalid(false)
    }
  }

  return (
    <span className={stateClass(cell)} style={cell.progress === 'partial' ? { '--week-share': share } as CSSProperties : undefined}>
      <input
        className="week-cell__input"
        value={draft ?? (saved > 0 ? typed(saved) : '')}
        placeholder={cell.off ? '–' : undefined}
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={key}
      />
    </span>
  )
}

export function CheckCell({ cell, label, onToggle }: { cell: WeekCell; label: string; onToggle: () => void }) {
  const done = cell.progress === 'done'
  return (
    <button type="button" className={stateClass(cell)} aria-label={label} aria-pressed={done} onClick={onToggle}>
      {done ? <Tick /> : cell.off && <span aria-hidden="true">–</span>}
    </button>
  )
}

/** Why a typed amount was not saved; an AmountCell names it with `errorId`. */
export function AmountError({ id }: { id: string }) {
  return (
    <p id={id} className="field-error amount-error" role="alert">
      {t('Use a number from {min} to {max}. The saved amount was kept.', { min: formatNumber(0.01), max: formatNumber(MAX_AMOUNT) })}
    </p>
  )
}

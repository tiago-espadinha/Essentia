import { formatNumber, useInk } from '@essentia/ui'
import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { dailyTarget, formatAmountShort, MAX_AMOUNT, parseDayAmount, typedAmount, type Habit } from '../../domain/habits'
import type { WeekCell } from '../../domain/week'
import { useNarrow } from '../../hooks/useNarrow'
import { t } from '../../locale'
import { AmountDialog } from './AmountDialog'
import { isLong, longDay, stateClass } from './cellText'
import { UnitText } from './UnitText'

// One habit on one day, as Week edits it: a yes/no cell toggles; an amount cell is typed in place, or on phones opens a dialog.

/** The hand-drawn tick of a done yes/no day. */
function Tick() {
  return (
    <svg className="week-cell__tick" width={20} height={20} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10.6C5.4 11.7 6.6 13.1 7.6 15C9.8 10.4 12.6 6.6 17.2 3.2" pathLength={1} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The hand-drawn cross of a due yes/no day left empty. */
function Cross() {
  return (
    <svg className="week-cell__cross" width={16} height={16} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      {/* Two strokes, one after the other. */}
      <path d="M5.2 4.8C8.4 8.2 11.6 11.4 15.2 15.4" pathLength={1} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15 4.6C11.8 8.4 8.8 11.6 4.8 15.2" pathLength={1} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

/** A due day up to today with nothing logged: it reads as a cross or a 0, never as blank. */
const isEmpty = (cell: WeekCell) => !cell.off && !cell.later && cell.progress === 'none'

/** How far the day got to its goal, 0 to 1. */
function shareOf(habit: Habit, cell: WeekCell): number {
  if (cell.progress !== 'partial') return cell.progress === 'done' ? 1 : 0
  const target = dailyTarget(habit)
  return target === null ? 0 : Math.min((habit.log[cell.day] ?? 0) / target, 1)
}

/** The hatching of a partly done cell. */
const shareStyle = (habit: Habit, cell: WeekCell) =>
  cell.progress === 'partial' ? ({ '--week-share': shareOf(habit, cell) } as CSSProperties) : undefined

/** An amount as its cell shows it: from 1,000 it is shortened. */
const cellAmount = (value: number) => (value < 1000 ? typedAmount(value) : formatAmountShort(value))

interface TapCellProps {
  habit: Habit
  cell: WeekCell
  label: string
  onLog: (value: number) => void
  open: boolean
  onOpen: (open: boolean) => void
}

interface AmountCellProps extends Omit<TapCellProps, 'open' | 'onOpen'> {
  invalid: boolean
  /** The message that names a bad entry. */
  errorId: string
  onInvalid: (invalid: boolean) => void
}

/** An amount day: typed in place from 768 px, set in a dialog on phones. */
export function AmountCell(props: AmountCellProps) {
  const { habit, cell, label, onLog, onInvalid } = props
  const narrow = useNarrow()
  const [open, setOpen] = useState(false)
  // Turning the phone past 768 px keeps an open dialog and what is typed in it.
  if (!narrow && !open) return <TypedCell {...props} />
  return (
    <TapCell habit={habit} cell={cell} label={label} onLog={onLog} open={open}
      onOpen={(next) => {
        setOpen(next)
        // An error left by typing in place, before the phone was turned, is over.
        onInvalid(false)
      }} />
  )
}

/** The cell as a button that opens the amount's dialog; its name carries the amount, since it has no value to read. */
function TapCell({ habit, cell, label, onLog, open, onOpen }: TapCellProps) {
  const saved = habit.log[cell.day] ?? 0
  const id = useId()
  const box = useRef<HTMLSpanElement>(null)
  useInk(box, label, shareOf(habit, cell))
  const shown = saved > 0 ? cellAmount(saved) : null
  return (
    <>
      <span ref={box} className={stateClass(cell)} style={shareStyle(habit, cell)}>
        <button id={id} type="button" className="week-cell__input" data-long={isLong(shown) || undefined} aria-haspopup="dialog"
          aria-label={cell.off && !shown ? label : `${label}, ${typedAmount(saved)}`} onClick={() => onOpen(true)}>
          {shown ?? <span className="week-cell__hint">{cell.off ? '–' : formatNumber(0)}</span>}
        </button>
      </span>
      {open && (
        <AmountDialog habit={habit} saved={saved} label={<><UnitText unit={habit.unit} />, {longDay(cell.day)}</>}
          returnFocusId={id} onLog={onLog} onClose={() => onOpen(false)} />
      )}
    </>
  )
}

/** Typed in place: Enter or leaving the cell saves, Escape puts the saved amount back, empty clears the day. */
function TypedCell({ habit, cell, label, invalid, errorId, onLog, onInvalid }: AmountCellProps) {
  const saved = habit.log[cell.day] ?? 0
  const [draft, setDraft] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const emptyId = useId()
  const box = useRef<HTMLSpanElement>(null)
  useInk(box, label, shareOf(habit, cell))
  const empty = isEmpty(cell)
  const shown = saved <= 0 ? '' : focused ? typedAmount(saved) : cellAmount(saved)

  function save() {
    if (draft === null) return
    setDraft(null)
    const value = parseDayAmount(draft)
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
    <span ref={box} className={stateClass(cell)} style={shareStyle(habit, cell)}>
      <input
        className="week-cell__input"
        value={draft ?? shown}
        // Typing goes back to full size.
        data-long={(!focused && isLong(shown)) || undefined}
        placeholder={cell.off ? '–' : empty ? formatNumber(0) : undefined}
        inputMode="decimal"
        autoComplete="off"
        // A shortened amount is named in full, so a screen reader hears 15000, not "15k".
        aria-label={saved >= 1000 ? `${label}, ${typedAmount(saved)}` : label}
        aria-invalid={invalid || undefined}
        aria-describedby={[empty && emptyId, invalid && errorId].filter(Boolean).join(' ') || undefined}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          save()
          setFocused(false)
        }}
        onKeyDown={key}
      />
      {empty && <span id={emptyId} hidden>{formatNumber(0)}</span>}
    </span>
  )
}

export function CheckCell({ cell, label, onToggle }: { cell: WeekCell; label: string; onToggle: () => void }) {
  const done = cell.progress === 'done'
  const emptyId = useId()
  const box = useRef<HTMLButtonElement>(null)
  useInk(box, label, done ? 1 : 0)
  const empty = isEmpty(cell)
  return (
    <button ref={box} type="button" className={stateClass(cell)} aria-label={label} aria-describedby={empty ? emptyId : undefined} aria-pressed={done} onClick={onToggle}>
      {done ? <Tick /> : cell.off ? <span aria-hidden="true">–</span> : empty && <Cross />}
      {empty && <span id={emptyId} hidden>{t('not done')}</span>}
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

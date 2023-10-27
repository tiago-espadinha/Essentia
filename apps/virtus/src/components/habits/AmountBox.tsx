import { CheckButton } from '@essentia/ui'
import { useState } from 'react'
import { controlId, dailyTarget, formatAmountShort, isDone, type Habit } from '../../domain/habits'
import { AmountDialog } from '../common/AmountDialog'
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
 * opens the dialog that sets today's amount. On phones the logged amount is written in the
 * box in place of the tick.
 */
export function AmountBox({ habit, today, label, onLog }: AmountBoxProps) {
  const saved = habit.log[today] ?? 0
  const target = dailyTarget(habit)
  const [open, setOpen] = useState(false)
  const figure = saved > 0 ? formatAmountShort(saved) : null

  return (
    <span className="amount-box">
      <CheckButton id={controlId(habit)} className="habit__check" checked={isDone(habit, today)}
        progress={target ? saved / target : 0} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)} />
      {figure && <span className="amount-box__figure" data-long={isLong(figure) || undefined} aria-hidden="true">{figure}</span>}
      {open && (
        <AmountDialog habit={habit} saved={saved} label={<UnitSentence template="{unit} today" unit={habit.unit} />}
          returnFocusId={controlId(habit)} onLog={onLog} onClose={() => setOpen(false)} />
      )}
    </span>
  )
}

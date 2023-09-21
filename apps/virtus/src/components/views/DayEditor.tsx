import { useState } from 'react'
import { t } from '../../locale'
import { describeSchedule, isNumeric, statsId, type Habit } from '../../domain/habits'
import { weekCell } from '../../domain/week'
import { CategoryMarker } from '../common/CategoryMarker'
import { openFromRow } from '../common/rowOpen'
import { AmountCell, AmountError, CheckCell } from '../common/DayCells'
import { cellLabel, longDay } from '../common/cellText'

interface DayEditorProps {
  habits: Habit[]
  /** Today or an earlier day. */
  day: string
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onShowStats: (habit: Habit) => void
}

const DAY_ERROR_ID = 'day-error'

/** Every habit on one day, in Week's cells, so a change here is the same change as in Week; a row opens its habit's page as in Week. */
export function DayEditor({ habits, day, today, onToggle, onLog, onShowStats }: DayEditorProps) {
  // The habit whose typed amount could not be read.
  const [invalid, setInvalid] = useState<string | null>(null)

  return (
    <section className="day-editor" aria-labelledby="day-editor-title">
      <h2 id="day-editor-title" className="day-editor__title">{longDay(day)}</h2>
      {invalid && <AmountError id={DAY_ERROR_ID} />}
      <ul className="day-editor__list">
        {habits.map((habit) => {
          const cell = weekCell(habit, day, today)
          const label = cellLabel(habit, cell)
          return (
            <li key={habit.id} className="day-editor__row" onClick={(event) => openFromRow(event, () => onShowStats(habit), '.week-cell')}>
              <CategoryMarker category={habit.category} />
              <span className="week__who">
                <button id={statsId(habit)} type="button" className="week__name" onClick={() => onShowStats(habit)}>
                  {habit.name}
                  <span className="visually-hidden">{t(', open its page')}</span>
                </button>
                <span className="week__schedule">{describeSchedule(habit)}</span>
              </span>
              {isNumeric(habit) ? (
                <AmountCell habit={habit} cell={cell} label={label} invalid={invalid === habit.id} errorId={DAY_ERROR_ID}
                  onLog={(value) => onLog(habit.id, day, value)}
                  onInvalid={(bad) => setInvalid((current) => (bad ? habit.id : current === habit.id ? null : current))} />
              ) : (
                <CheckCell cell={cell} label={label} onToggle={() => onToggle(habit.id, day)} />
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

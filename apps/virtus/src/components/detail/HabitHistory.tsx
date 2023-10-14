import { Button, formatDate, formatNumber } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { addDays, isNumeric, noteOf, type Habit } from '../../domain/habits'
import { ENTRY_STATE_LABELS, groupByMonth, HISTORY_BATCH, historyOf } from '../../domain/history'
import { weekCell } from '../../domain/week'
import { t } from '../../locale'
import { cellLabel } from '../common/cellText'
import { AmountCell, AmountError, CheckCell } from '../common/DayCells'
import { NoteField } from '../habits/NoteField'

interface HabitHistoryProps {
  habit: Habit
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onNote: (id: string, day: string, text: string) => void
  /** On a phone the list starts at the last 7 days; All history, here, opens the rest. */
  narrow: boolean
  all: boolean
  onAll: (all: boolean) => void
}

/** How many days a phone lists before All history. */
const RECENT_DAYS = 7

// Day keys are read at local noon, as elsewhere in Virtus, so the shown date is the stored one.
const monthName = (month: string) => formatDate(new Date(`${month}-01T12:00:00`), { month: 'long', year: 'numeric' })
const dayName = (day: string) => formatDate(new Date(`${day}T12:00:00`), { weekday: 'short', day: 'numeric', month: 'short' })
const entryId = (day: string) => `history-day-${day}`
const HISTORY_ERROR_ID = 'history-error'

/** Every due or logged day of a habit, newest first by month, a batch at a time, each in Week's cell, with its note when the habit asks for notes. */
export function HabitHistory({ habit, today, onToggle, onLog, onNote, narrow, all, onAll }: HabitHistoryProps) {
  // Days listed once stay listed, so clearing a bonus day does not pull its row away mid-edit.
  const [listed] = useState(() => new Set<string>())
  const entries = historyOf(habit, today, listed)
  for (const { day } of entries) listed.add(day)
  const logged = entries.filter((entry) => entry.value > 0).length
  const [shown, setShown] = useState(HISTORY_BATCH)
  // Whether the last typed amount could not be read.
  const [invalid, setInvalid] = useState(false)
  // After "Show older", focus moves to the first row it revealed.
  const focusDay = useRef<string | null>(null)
  useEffect(() => {
    if (focusDay.current) document.getElementById(entryId(focusDay.current))?.focus()
    focusDay.current = null
  }, [shown])

  const recentOnly = narrow && !all
  const recent = recentOnly ? entries.filter(({ day }) => day > addDays(today, -RECENT_DAYS)) : entries
  const months = groupByMonth(recent, recentOnly ? recent.length : shown)
  const remaining = recentOnly ? 0 : Math.max(0, entries.length - shown)

  return (
    <section className="detail__section history" aria-labelledby="history-title">
      <div className="detail__head">
        <h2 id="history-title" className="detail__title">{t('History')}</h2>
        <span className="label">{logged === 0 ? t('No check-ins yet.') : t(logged === 1 ? '{count} day logged' : '{count} days logged', { count: formatNumber(logged) })}</span>
      </div>
      {narrow && entries.length > 0 && (
        <Button variant="text" className="history__all" aria-expanded={all} onClick={() => onAll(!all)}>
          {t(all ? 'Last 7 days' : 'All history')}
        </Button>
      )}
      {recentOnly && entries.length > 0 && recent.length === 0 && <p className="label history__quiet">{t('Nothing in the last 7 days.')}</p>}
      {invalid && <AmountError id={HISTORY_ERROR_ID} />}
      {months.map(({ month, total, entries: rows }) => (
        <section key={month} className="history__month" aria-labelledby={`history-month-${month}`}>
          <h3 id={`history-month-${month}`} className="history__month-title">
            {monthName(month)}{' '}
            <span className="label">{t(total === 1 ? '{count} day' : '{count} days', { count: formatNumber(total) })}</span>
          </h3>
          <ol className="history__entries">
            {rows.map(({ day, state }) => {
              const cell = weekCell(habit, day, today)
              const label = cellLabel(habit, cell)
              return (
                <li key={day} id={entryId(day)} className="history__entry" tabIndex={-1}>
                  <time dateTime={day}>{dayName(day)}</time>
                  {isNumeric(habit) ? (
                    <AmountCell habit={habit} cell={cell} label={label} invalid={invalid} errorId={HISTORY_ERROR_ID}
                      onLog={(value) => onLog(habit.id, day, value)} onInvalid={setInvalid} />
                  ) : (
                    <CheckCell cell={cell} label={label} onToggle={() => onToggle(habit.id, day)} />
                  )}
                  {habit.askNote && (
                    <NoteField id={`history-note-${day}`} note={noteOf(habit, day)} label={t('Note for {date}', { date: dayName(day) })}
                      onNote={(text) => onNote(habit.id, day, text)} />
                  )}
                  <span className={`history__state${state ? ` history__state--${state}` : ''}`}>{state && t(ENTRY_STATE_LABELS[state])}</span>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      {remaining > 0 && (
        <button
          type="button"
          className="button-ghost history__more"
          onClick={() => {
            focusDay.current = entries[shown].day
            setShown(shown + HISTORY_BATCH)
          }}
        >
          {t('Show older')}
          <span className="label">· {t('{count} more', { count: formatNumber(remaining) })}</span>
        </button>
      )}
    </section>
  )
}

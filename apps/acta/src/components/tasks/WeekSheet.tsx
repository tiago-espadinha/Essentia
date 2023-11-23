import { currentLocale, PlusIcon } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { addDays, formatDue, weekSheet, type Task } from '../../domain/tasks'
import { planButtonId } from './ids'
import { TaskSection } from './TaskSection'

interface WeekSheetProps {
  /** The tasks the view shows: due in the week or after it, in order. */
  tasks: Task[]
  /** The days with an open task, filtered out or not. */
  planned: Set<string>
  today: string
  monday: string
  onPlan: (due: string) => void
  renderTask: (task: Task, showDay: boolean) => ReactNode
}

/** "Tomorrow", or the weekday. */
function dayName(due: string, today: string): string {
  if (due === addDays(today, 1)) return t('Tomorrow')
  return new Date(`${due}T00:00:00Z`).toLocaleDateString(currentLocale(), { weekday: 'long', timeZone: 'UTC' })
}

/** Upcoming: the week's days after today, each with its rows or what stands in for them, then Later. */
export function WeekSheet({ tasks, planned, today, monday, onPlan, renderTask }: WeekSheetProps) {
  const { days, later } = weekSheet(tasks, today, monday)
  return (
    <>
      <div className="week">
        {days.map((day) => {
          const headingId = `day-${day.due}`
          const empty = day.tasks.length === 0
          // A day the filters emptied is not free.
          const hidden = empty && planned.has(day.due)
          const name = dayName(day.due, today)
          return (
            <section key={day.due} className={empty ? 'day day--empty' : 'day'} aria-labelledby={headingId}>
              <h2 id={headingId} className="day__title">
                <span className="day__name">{name}</span>{' '}
                <span className="day__date">
                  {formatDue(day.due)}
                  {/* Phones have no line under the heading to say it in. */}
                  {empty && <span className="day__state">, {hidden ? t('nothing matches') : t('nothing planned')}</span>}
                </span>
              </h2>
              {!empty ? (
                <ul className="tasks" aria-labelledby={headingId}>{day.tasks.map((task) => renderTask(task, false))}</ul>
              ) : hidden ? (
                <p className="day__none">{t('Nothing matches')}</p>
              ) : (
                // Seven alike would not tell their days apart, so each name says its own.
                <button
                  type="button"
                  id={planButtonId(day.due)}
                  className="day__none day__plan"
                  aria-label={t('Nothing planned. Add a task for {day}', { day: `${name}, ${formatDue(day.due)}` })}
                  onClick={() => onPlan(day.due)}
                >
                  <PlusIcon />
                  {t('Nothing planned')}
                </button>
              )}
            </section>
          )
        })}
      </div>
      <TaskSection id="upcoming-later" title={t('Later')} count={later.length}>
        {later.map((task) => renderTask(task, true))}
      </TaskSection>
    </>
  )
}

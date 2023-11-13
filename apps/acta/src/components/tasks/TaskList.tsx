import { Button, currentLocale } from '@essentia/ui'
import type { ReactNode } from 'react'
import { t } from '../../locale'
import { addDays, formatDue, groupUpcoming, type Task, type TaskList as List } from '../../domain/tasks'

interface TaskListProps {
  list: List
  tasks: Task[]
  today: string
  /** A filter narrows the list, so its empty state offers to clear them. */
  narrowed: boolean
  onClearFilters: () => void
  renderTask: (task: Task) => ReactNode
}

const EMPTY_TITLES: Record<List, string> = {
  today: 'Nothing due today.',
  upcoming: 'Nothing coming up.',
  someday: 'Nothing for someday.',
  done: 'Nothing done yet.',
}

/** "Tomorrow", or the weekday, for a day in the coming week. */
function dayName(due: string, today: string): string {
  if (due === addDays(today, 1)) return t('Tomorrow')
  return new Date(`${due}T00:00:00Z`).toLocaleDateString(currentLocale(), { weekday: 'long', timeZone: 'UTC' })
}

/** The view's rows; Upcoming sits under a heading per day of the coming week, then Later. */
export function TaskList({ list, tasks, today, narrowed, onClearFilters, renderTask }: TaskListProps) {
  if (tasks.length === 0 && narrowed) {
    return (
      <div className="empty empty--filtered">
        <h2 className="empty__title">{t('No tasks match.')}</h2>
        <Button onClick={onClearFilters}>{t('Clear filters')}</Button>
      </div>
    )
  }
  if (tasks.length === 0) {
    return (
      <div className="empty empty--filtered">
        <h2 className="empty__title">{t(EMPTY_TITLES[list])}</h2>
        {list === 'today' && <p className="empty__text">{t('Tasks without a date wait in Someday.')}</p>}
      </div>
    )
  }
  if (list !== 'upcoming') return <ul className="tasks" aria-labelledby="list-title">{tasks.map(renderTask)}</ul>

  return groupUpcoming(tasks, today).map((group) => {
    const headingId = `day-${group.due}`
    return (
      <section key={group.due} className="day" aria-labelledby={headingId}>
        <h2 id={headingId} className="day__title">
          {group.due === 'later' ? (
            t('Later')
          ) : (
            <>
              {dayName(group.due, today)}{' '}
              <span className="day__date">· {formatDue(group.due)}</span>
            </>
          )}
        </h2>
        <ul className="tasks">{group.tasks.map(renderTask)}</ul>
      </section>
    )
  })
}

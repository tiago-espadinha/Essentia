import { Button, currentLocale } from '@essentia/ui'
import { Fragment, type ReactNode } from 'react'
import { t } from '../../locale'
import {
  addDays,
  formatDue,
  groupUpcoming,
  TODAY_GROUPS,
  todayGroup,
  type Task,
  type TaskList as List,
  type TodayGroup,
} from '../../domain/tasks'
import { TaskSection } from './TaskSection'

interface TaskListProps {
  list: List
  tasks: Task[]
  today: string
  /** A filter narrows the list, so its empty state offers to clear them. */
  narrowed: boolean
  onClearFilters: () => void
  /** A task the folded Done group must not hide: open in the editor, or waiting for Keep mine or Use theirs. */
  holdsOpen: (id: string) => boolean
  renderTask: (task: Task) => ReactNode
}

const EMPTY_TITLES: Record<List, string> = {
  today: 'Nothing due today.',
  upcoming: 'Nothing coming up.',
  someday: 'Nothing for someday.',
  done: 'Nothing done yet.',
}

const GROUP_TITLES: Record<TodayGroup, string> = { overdue: 'Overdue', todo: 'To do', done: 'Done' }

/** "Tomorrow", or the weekday, for a day in the coming week. */
function dayName(due: string, today: string): string {
  if (due === addDays(today, 1)) return t('Tomorrow')
  return new Date(`${due}T00:00:00Z`).toLocaleDateString(currentLocale(), { weekday: 'long', timeZone: 'UTC' })
}

/**
 * The view's rows. Today sits in its Overdue, To do and Done groups; Upcoming
 * under a heading per day of the coming week, then Later.
 */
export function TaskList({ list, tasks, today, narrowed, onClearFilters, holdsOpen, renderTask }: TaskListProps) {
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
  if (list === 'today') {
    // Said only of the whole day: a filter may be hiding what is left.
    const allDone = !narrowed && tasks.every((task) => task.completed)
    return TODAY_GROUPS.map((group) => {
      const members = tasks.filter((task) => todayGroup(task, today) === group)
      return (
        <Fragment key={group}>
          {group === 'done' && allDone && <p className="tasks-clear">{t('Everything due today is done.')}</p>}
          <TaskSection
            id={`today-${group}`}
            title={t(GROUP_TITLES[group])}
            count={members.length}
            foldable={group === 'done'}
            heldOpen={group === 'done' && members.some((task) => holdsOpen(task.id))}
          >
            {members.map(renderTask)}
          </TaskSection>
        </Fragment>
      )
    })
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

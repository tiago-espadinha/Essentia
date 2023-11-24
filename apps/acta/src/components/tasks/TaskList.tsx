import { Button } from '@essentia/ui'
import { Fragment, type ReactNode } from 'react'
import { t } from '../../locale'
import {
  TODAY_GROUPS,
  todayGroup,
  type Task,
  type TaskList as List,
  type TodayGroup,
} from '../../domain/tasks'
import { TaskSection } from './TaskSection'

interface TaskListProps {
  /** Upcoming has its own sheet, in WeekSheet. */
  list: Exclude<List, 'upcoming'>
  tasks: Task[]
  today: string
  /** A filter narrows the list, so its empty state offers to clear them. */
  narrowed: boolean
  onClearFilters: () => void
  /** A task the folded Done group must not hide: open in the editor, or waiting for Keep mine or Use theirs. */
  holdsOpen: (id: string) => boolean
  renderTask: (task: Task) => ReactNode
}

const EMPTY_TITLES: Record<TaskListProps['list'], string> = {
  today: 'Nothing due today.',
  someday: 'Nothing for someday.',
  done: 'Nothing done yet.',
}

const GROUP_TITLES: Record<TodayGroup, string> = { overdue: 'Overdue', todo: 'To do', done: 'Done' }

/** A filtered view with nothing to show. */
export function NoMatch({ onClearFilters }: { onClearFilters: () => void }) {
  return (
    <div className="empty empty--filtered">
      <h2 className="empty__title">{t('No tasks match.')}</h2>
      <Button onClick={onClearFilters}>{t('Clear filters')}</Button>
    </div>
  )
}

/** The rows of Today, in its Overdue, To do and Done groups, and the plain list of Someday and Done. */
export function TaskList({ list, tasks, today, narrowed, onClearFilters, holdsOpen, renderTask }: TaskListProps) {
  if (tasks.length === 0 && narrowed) return <NoMatch onClearFilters={onClearFilters} />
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
  return <ul className="tasks" aria-labelledby="list-title">{tasks.map(renderTask)}</ul>
}

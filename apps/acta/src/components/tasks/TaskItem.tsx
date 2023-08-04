import { t } from '../../locale'
import { CategoryMarker, Checkbox } from '@essentia/ui'
import { useEffect, useRef } from 'react'
import { formatDue, isOverdue, stepProgress, type Priority, type Task } from '../../domain/tasks'
import type { ConflictKind } from '../../data/sync'
import { editButtonId } from './ids'

const CONFLICT_TEXT: Record<ConflictKind, string> = {
  changed: 'Changed on another device.',
  'deleted-there': 'Deleted on another device.',
  'deleted-here': 'You deleted this, but it changed on another device.',
}

const PRIORITY_TEXT: Record<Exclude<Priority, 'none'>, string> = {
  low: 'Low priority',
  medium: 'Medium priority',
  high: 'High priority',
}

/** Asks a row to focus its checkbox; a new object asks again. */
export interface FocusRequest {
  id: string
}

interface TaskItemProps {
  task: Task
  today: string
  /** The hue of the task's category marker. */
  tone: number
  /** False hides the due day, as in Today for tasks due today; a time still shows. */
  showDay?: boolean
  focusRequest?: FocusRequest
  /** Set while this task waits for Keep mine or Use theirs. */
  conflict?: ConflictKind | null
  onResolve?: (id: string, keepMine: boolean) => void
  onFocused: () => void
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onEdit: (id: string) => void
}

export function TaskItem({
  task,
  today,
  tone,
  showDay = true,
  focusRequest,
  conflict = null,
  onResolve = () => {},
  onFocused,
  onToggle,
  onDelete,
  onEdit,
}: TaskItemProps) {
  const textId = `task-${task.id}`
  const overdue = isOverdue(task, today)
  const progress = stepProgress(task)
  const checkRef = useRef<HTMLInputElement>(null)

  // Each request is used once, so a row scrolled back into view by a filter
  // does not take focus again.
  useEffect(() => {
    if (!focusRequest) return
    checkRef.current?.focus()
    onFocused()
  }, [focusRequest, onFocused])

  return (
    <li className={task.completed ? 'task task--done' : 'task'} data-motion-item={task.id}>
      <Checkbox
        ref={checkRef}
        className="task__check"
        checked={task.completed}
        onChange={() => onToggle(task.id)}
        aria-labelledby={textId}
      />
      <div className="task__body">
        <p id={textId} className="task__text">
          {task.text}
        </p>
        <p className="task__meta">
          {task.priority !== 'none' && (
            <span className={`task__priority task__priority--${task.priority}`}>
              {t(PRIORITY_TEXT[task.priority])}
            </span>
          )}
          <span className="task__tag">
            <CategoryMarker tone={tone} />
            {task.category}
          </span>
          {progress && (
            <span className="task__steps">
              <span aria-hidden="true">{progress.done}/{progress.total}</span>
              <span className="visually-hidden">{t('{done} of {total} steps done', progress)}</span>
            </span>
          )}
        </p>
        {conflict && (
          <div className="task__conflict" role="group" aria-label={t('Sync conflict')}>
            <p className="task__conflict-text">{t(CONFLICT_TEXT[conflict])}</p>
            <div className="task__conflict-actions">
              <button type="button" className="task__resolve" onClick={() => onResolve(task.id, true)}>
                {t('Keep mine')}<span className="visually-hidden"> “{task.text}”</span>
              </button>
              <button type="button" className="task__resolve" onClick={() => onResolve(task.id, false)}>
                {t('Use theirs')}<span className="visually-hidden"> “{task.text}”</span>
              </button>
            </div>
          </div>
        )}
        <div className="task__actions">
          {/* Below 768 px this button covers the row, so a tap opens the dialog, where Delete waits. */}
          <button
            id={editButtonId(task.id)}
            type="button"
            className="task__action task__action--edit"
            onClick={() => onEdit(task.id)}
          >
            <span className="task__action-label">{t('Edit')}</span>
            <span className="visually-hidden"> “{task.text}”</span>
          </button>
          <button type="button" className="task__action task__action--delete" onClick={() => onDelete(task.id)}>
            {t('Delete')}<span className="visually-hidden"> “{task.text}”</span>
          </button>
        </div>
      </div>
      {task.due && (showDay || task.time) && (
        <span className={overdue ? 'task__due task__due--over' : 'task__due'}>
          {overdue ? t('Overdue · ') : <span className="visually-hidden">{t('Due ')}</span>}
          {showDay && <time dateTime={task.due}>{formatDue(task.due)}</time>}
          {task.time && (
            <>
              {showDay && ' '}
              <time dateTime={`${task.due}T${task.time}`}>{task.time}</time>
            </>
          )}
        </span>
      )}
    </li>
  )
}

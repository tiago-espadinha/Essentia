import { t } from '../../locale'
import { CategoryMarker, Checkbox } from '@essentia/ui'
import { useEffect, useRef } from 'react'
import { formatDue, isOverdue, PRIORITY_NAMES, stepProgress, type Task } from '../../domain/tasks'
import type { ConflictKind } from '../../data/sync'
import { openFromRow } from '../common/rowOpen'
import { nameButtonId } from './ids'

const CONFLICT_TEXT: Record<ConflictKind, string> = {
  changed: 'Changed on another device.',
  'deleted-there': 'Deleted on another device.',
  'deleted-here': 'You deleted this, but it changed on another device.',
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
  onEdit,
}: TaskItemProps) {
  const textId = `task-${task.id}`
  const overdue = isOverdue(task, today)
  const progress = stepProgress(task)
  const stepsId = `${textId}-steps`
  const checkRef = useRef<HTMLInputElement>(null)

  // Each request is used once, so a row scrolled back into view by a filter
  // does not take focus again.
  useEffect(() => {
    if (!focusRequest) return
    const check = checkRef.current
    check?.focus()
    // A row in the folded Done group on phones cannot take focus: its fold button does.
    if (document.activeElement !== check) check?.closest('.task-group')?.querySelector<HTMLElement>('.task-group__fold')?.focus()
    onFocused()
  }, [focusRequest, onFocused])

  return (
    <li
      className={task.completed ? 'task task--done' : 'task'}
      data-motion-item={task.id}
      onClick={(event) => openFromRow(event, () => onEdit(task.id), '.task__conflict')}
    >
      <Checkbox
        ref={checkRef}
        className="task__check"
        checked={task.completed}
        progress={progress ? progress.done / progress.total : 0}
        onChange={() => onToggle(task.id)}
        aria-labelledby={textId}
        aria-describedby={progress ? stepsId : undefined}
      />
      <div className="task__body">
        <button
          id={nameButtonId(task.id)}
          type="button"
          className="task__name"
          aria-haspopup="dialog"
          onClick={() => onEdit(task.id)}
        >
          <span id={textId} className="task__text">
            {task.text}
          </span>
        </button>
        <p className="task__meta">
          <span className="task__tag">
            <CategoryMarker tone={tone} />
            {task.category}
          </span>
          {task.priority !== 'none' && (
            <>
              <span aria-hidden="true">·</span>
              <span className={`task__priority task__priority--${task.priority}`}>
                {t(PRIORITY_NAMES[task.priority])}
              </span>
            </>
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
      </div>
      {progress && (
        <p id={stepsId} className="task__steps">
          <span aria-hidden="true">{t(progress.total === 1 ? '{done} of {total} step' : '{done} of {total} steps', progress)}</span>
          <span className="visually-hidden">{t('{done} of {total} steps done', progress)}</span>
        </p>
      )}
      {task.due && (showDay || task.time) && (
        <span className={overdue ? 'task__due task__due--over' : 'task__due'}>
          {/* The colour and the group heading show it; the words are for screen readers. */}
          <span className="visually-hidden">{overdue ? t('Overdue · ') : t('Due ')}</span>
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

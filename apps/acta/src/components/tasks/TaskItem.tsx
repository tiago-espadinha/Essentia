import { t } from '../../locale'
import { CategoryMarker, Checkbox, useInk } from '@essentia/ui'
import { useEffect, useRef } from 'react'
import { formatDue, isOverdue, PRIORITY_NAMES, stepProgress, type Task } from '../../domain/tasks'
import type { ConflictKind } from '../../data/sync'
import { openFromRow } from '../common/rowOpen'
import { ConflictNotice } from './ConflictNotice'
import { nameButtonId } from './ids'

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
  /** Set while the task is open in the panel beside the list. */
  open?: boolean
  /** True when opening the row raises the dialog rather than the panel. */
  popup?: boolean
  /** Set while this task waits for Keep mine or Use theirs. */
  conflict?: ConflictKind | null
  onResolve?: (id: string, keepMine: boolean) => void
  onFocused: () => void
  onToggle: (id: string) => void
  /** `byKeyboard` is set for Enter or Space on the name. */
  onEdit: (id: string, byKeyboard?: boolean) => void
}

export function TaskItem({
  task,
  today,
  tone,
  showDay = true,
  focusRequest,
  open = false,
  popup = true,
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
  const rowRef = useRef<HTMLLIElement>(null)
  useInk(rowRef, textId, task.completed ? 1 : 0)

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
      ref={rowRef}
      className={['task', task.completed && 'task--done', open && 'task--open'].filter(Boolean).join(' ')}
      data-motion-item={task.id}
      onClick={(event) => openFromRow(event, () => onEdit(task.id), '.task__conflict')}
    >
      <Checkbox
        ref={checkRef}
        inkKey={task.id}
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
          aria-haspopup={popup ? 'dialog' : undefined}
          aria-current={open ? 'true' : undefined}
          // A key press on a button arrives as a click that counts no presses.
          onClick={(event) => onEdit(task.id, event.detail === 0)}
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
        {conflict && <ConflictNotice kind={conflict} name={task.text} onResolve={(mine) => onResolve(task.id, mine)} />}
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

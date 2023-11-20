import { t } from '../../locale'
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button, Dialog } from '@essentia/ui'
import { appendStep, LIMITS, type Task, type TaskDraft } from '../../domain/tasks'
import { DuePicker } from './DuePicker'
import { PrioritySwitch } from './PrioritySwitch'
import { StepsEditor } from './StepsEditor'
import { TimeField } from './TimeField'

interface TaskDialogProps {
  /** The task to edit; without one the dialog writes a new task. */
  task?: Task
  today: string
  /** A new task's starting due day: today when opened from the Today list. */
  initialDue?: string
  categories: string[]
  /** Gets focus back on close: the opener. */
  returnFocusId: string
  onSave: (draft: TaskDraft) => void
  onDelete?: () => void
  onClose: () => void
}

/** The full task editor, for both "New task" and opening a row. */
export function TaskDialog({ task, today, initialDue = '', categories, returnFocusId, onSave, onDelete, onClose }: TaskDialogProps) {
  const [draft, setDraft] = useState<TaskDraft>(
    task
      ? { text: task.text, category: task.category, due: task.due, priority: task.priority, steps: task.steps ?? [], time: task.time ?? '' }
      : { text: '', category: '', due: initialDue, priority: 'none', steps: [], time: '' },
  )
  const [newStep, setNewStep] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [dueInvalid, setDueInvalid] = useState(false)
  const [timeInvalid, setTimeInvalid] = useState(false)
  const dueRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLInputElement>(null)
  const prefix = task ? `edit-${task.id}` : 'new'
  const id = (field: string) => `${prefix}-${field}`

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!draft.text.trim()) {
      setInvalid(true)
    } else if (dueRef.current?.validity.badInput) {
      setDueInvalid(true)
      dueRef.current?.focus()
    } else if (timeRef.current?.validity.badInput) {
      setTimeInvalid(true)
      timeRef.current?.focus()
    } else {
      // A step typed but not yet added is kept rather than lost on Save.
      onSave({ ...draft, steps: appendStep(draft.steps ?? [], newStep) })
    }
  }

  function closeOnEscape(event: KeyboardEvent) {
    // Escape in the category field closes its suggestions, not the dialog.
    const fromSuggestions = event.target instanceof HTMLInputElement && event.target.list !== null
    if (event.key !== 'Escape' || fromSuggestions) return
    // Handled here, so the dialog's own cancel does not close it a second time.
    event.preventDefault()
    onClose()
  }

  return (
    <Dialog
      title={task ? t('Edit task') : t('New task')}
      titleId={id('title')}
      returnFocusId={returnFocusId}
      onClose={onClose}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" onClick={onDelete}>
              {t('Delete')}
            </Button>
          )}
          <Button onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button variant="primary" type="submit" form={id('form')}>
            {task ? t('Save') : t('Create task')}
          </Button>
        </>
      }
    >
      <form id={id('form')} className="editor" onSubmit={submit} onKeyDown={closeOnEscape} noValidate>
        <div className="field">
          <label className="label" htmlFor={id('text')}>
            {t('Task')}
          </label>
          <input
            id={id('text')}
            className="input"
            value={draft.text}
            maxLength={LIMITS.text}
            onChange={(event) => {
              setDraft({ ...draft, text: event.target.value })
              setInvalid(false)
            }}
            autoComplete="off"
            aria-invalid={invalid}
            aria-describedby={invalid ? id('error') : undefined}
          />
          {invalid && (
            <p id={id('error')} className="field-error">
              {t('A task needs some text.')}
            </p>
          )}
        </div>
        <DuePicker
          id={id('due')}
          today={today}
          value={draft.due}
          inputRef={dueRef}
          invalid={dueInvalid}
          onChange={(due, partial) => {
            // A time goes with its day, but waits while a date is half typed.
            setDraft((current) => ({ ...current, due, time: due || partial ? current.time : '' }))
            setDueInvalid(false)
            if (!due) setTimeInvalid(false)
          }}
        />
        <div className="editor__row">
          {draft.due !== '' && (
            <TimeField
              id={id('due-time')}
              label={t('Time, if it has one')}
              inputRef={timeRef}
              value={draft.time ?? ''}
              invalid={timeInvalid}
              onChange={(time) => {
                setDraft((current) => ({ ...current, time }))
                setTimeInvalid(false)
              }}
            />
          )}
          <div className="field">
            <label className="label" htmlFor={id('category')}>
              {t('Category')}
            </label>
            <input
              id={id('category')}
              className="input"
              value={draft.category}
              maxLength={LIMITS.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              list={id('categories')}
              autoComplete="off"
            />
            <datalist id={id('categories')}>
              {categories.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
          </div>
        </div>
        <PrioritySwitch
          name={id('priority')}
          value={draft.priority}
          onChange={(priority) => setDraft((current) => ({ ...current, priority }))}
        />
        <StepsEditor
          idPrefix={prefix}
          steps={draft.steps ?? []}
          onChange={(edit) => setDraft((current) => ({ ...current, steps: edit(current.steps ?? []) }))}
          newText={newStep}
          onNewTextChange={setNewStep}
        />
      </form>
    </Dialog>
  )
}

import { Button, Checkbox, CloseIcon, IconButton } from '@essentia/ui'
import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import type { ConflictKind } from '../../data/sync'
import { addDays, LIMITS, stepProgress, type Task, type TaskDraft } from '../../domain/tasks'
import { useDraft } from '../../hooks/useDraft'
import { t } from '../../locale'
import { ConflictNotice } from './ConflictNotice'
import { PANEL_ID } from './ids'
import { DueDateField } from './DueDateField'
import { PrioritySelect } from './PrioritySelect'
import { StepsEditor } from './StepsEditor'

/** Keys that type into a date or time field, as against picking from the browser's picker. */
const TYPING = /^([0-9ap]|Backspace|Delete|ArrowUp|ArrowDown)$/i

interface Dates {
  due?: string
  time?: string
}

interface TaskPanelProps {
  task: Task
  today: string
  categories: string[]
  conflict: ConflictKind | null
  onResolve: (keepMine: boolean) => void
  /** Saves the fields returned, worked out on the newest copy of the task. */
  onPatch: (fields: (task: Task) => Partial<TaskDraft>) => void
  onToggle: () => void
  onTomorrow: () => void
  onDelete: () => void
  onClose: () => void
  /** The panel went away while it held focus. */
  onLostFocus: () => void
}

/** The open task beside the list. Picks and ticks save at once, text on Enter or on leaving its field. */
export function TaskPanel({
  task, today, categories, conflict, onResolve, onPatch, onToggle, onTomorrow, onDelete, onClose, onLostFocus,
}: TaskPanelProps) {
  const prefix = `edit-${task.id}`
  const id = (field: string) => `${prefix}-${field}`
  const panelRef = useRef<HTMLElement>(null)
  const dueRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLInputElement>(null)
  const [newStep, setNewStep] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [dueInvalid, setDueInvalid] = useState(false)
  const [timeInvalid, setTimeInvalid] = useState(false)
  const progress = stepProgress(task)
  // Deleted here, changed there: there is nothing to edit until one of the two is chosen.
  const locked = conflict === 'deleted-here'

  // Leaving a field can be what closes the panel (Tab after a new date): the panel is
  // gone before the next control takes focus, so where focus was heading counts too.
  const heading = useRef(false)

  const lost = useRef(onLostFocus)
  useLayoutEffect(() => { lost.current = onLostFocus })
  useLayoutEffect(() => {
    const panel = panelRef.current
    // Runs before the panel leaves the page, while what held focus can still be told.
    return () => { if (heading.current || panel?.contains(document.activeElement)) lost.current() }
  }, [])

  const name = useDraft(task.text, (text) => {
    if (text.trim()) onPatch(() => ({ text }))
    else setInvalid(true)
  })
  const category = useDraft(task.category, (value) => onPatch(() => ({ category: value })))
  const nameRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const field = nameRef.current
    if (!field || !window.CSS?.supports || CSS.supports('field-sizing', 'content')) return
    field.style.height = 'auto'
    field.style.height = `${field.scrollHeight}px`
  }, [name.value])

  // The day and time share one draft: typed, they wait for Enter or leaving; picked, they save at once.
  const [dates, setDates] = useState<Dates | null>(null)
  const pending = useRef<Dates | null>(null)
  const partial = useRef({ due: false, time: false })
  const typing = useRef(false)

  function commitDates() {
    const draft = pending.current
    pending.current = null
    setDates(null)
    const badDue = partial.current.due || Boolean(dueRef.current?.validity.badInput)
    const badTime = partial.current.time || Boolean(timeRef.current?.validity.badInput)
    partial.current = { due: false, time: false }
    // A partial entry keeps the saved value, and takes with it the time a half-typed day cleared.
    if (badDue) {
      setDueInvalid(true)
      if (dueRef.current) dueRef.current.value = task.due
      return
    }
    if (badTime) {
      setTimeInvalid(true)
      if (timeRef.current) timeRef.current.value = task.time ?? ''
    }
    const fields: Dates = {}
    if (draft?.due !== undefined && draft.due !== task.due) fields.due = draft.due
    if (!badTime && draft?.time !== undefined && draft.time !== (task.time ?? '')) fields.time = draft.time
    if (Object.keys(fields).length > 0) onPatch(() => fields)
  }

  const flushDates = useRef(commitDates)
  useLayoutEffect(() => { flushDates.current = commitDates })
  useEffect(() => () => { if (pending.current) flushDates.current() }, [])

  function changeDate(field: 'due' | 'time', value: string) {
    pending.current = { ...pending.current, [field]: value }
    setDates(pending.current)
    partial.current[field] = Boolean((field === 'due' ? dueRef : timeRef).current?.validity.badInput)
    if (field === 'due') setDueInvalid(false)
    else setTimeInvalid(false)
    if (!typing.current) commitDates()
  }

  const isDateInput = (target: EventTarget) => target === dueRef.current || target === timeRef.current

  function onDateKey(event: KeyboardEvent) {
    if (!isDateInput(event.target)) return
    if (event.key === 'Enter') commitDates()
    else if (event.key === 'Escape' && (pending.current || dueRef.current?.validity.badInput || timeRef.current?.validity.badInput)) {
      event.preventDefault()
      pending.current = null
      partial.current = { due: false, time: false }
      setDates(null)
      if (dueRef.current) dueRef.current.value = task.due
      if (timeRef.current) timeRef.current.value = task.time ?? ''
    } else if (!event.altKey && TYPING.test(event.key)) typing.current = true
  }

  function onDateBlur(event: FocusEvent) {
    if (!isDateInput(event.target)) return
    typing.current = false
    commitDates()
  }

  const due = dates?.due ?? task.due
  const canMove = !task.completed && task.due !== addDays(today, 1)

  return (
    <section
      ref={panelRef}
      id={PANEL_ID}
      className="panel"
      aria-label={task.text}
      tabIndex={-1}
      onFocus={() => { heading.current = false }}
      onBlur={(event) => { heading.current = event.currentTarget.contains(event.relatedTarget) }}
    >
      <div className="panel__head">
        <Checkbox
          inkKey={task.id}
          className="panel__check"
          checked={task.completed}
          progress={progress ? progress.done / progress.total : 0}
          disabled={locked}
          onChange={onToggle}
          aria-label={t('Done: {task}', { task: task.text })}
        />
        <div className="panel__name">
          <textarea
            ref={nameRef}
            id={id('text')}
            className="input panel__text"
            rows={1}
            value={name.value}
            maxLength={LIMITS.text}
            disabled={locked}
            onChange={(event) => {
              name.change(event.target.value.replace(/[\r\n]+/g, ' '))
              setInvalid(false)
            }}
            onBlur={name.commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
                name.commit()
              } else if (event.key === 'Escape' && name.dirty) {
                event.preventDefault()
                name.restore()
              }
            }}
            aria-label={t('Task')}
            aria-invalid={invalid}
            aria-describedby={invalid ? id('error') : undefined}
          />
          {invalid && (
            <p id={id('error')} className="field-error" role="alert">
              {t('A task needs some text.')}
            </p>
          )}
        </div>
        <IconButton className="panel__close" label={t('Close')} icon={<CloseIcon />} onClick={onClose} />
      </div>
      {conflict && (
        <ConflictNotice
          kind={conflict}
          name={task.text}
          onResolve={(mine) => {
            // The buttons go with the choice; the panel keeps focus, and Escape with it.
            panelRef.current?.focus()
            onResolve(mine)
          }}
        />
      )}
      <fieldset className="panel__body" disabled={locked}>
        <div
          className="panel__fields"
          onKeyDown={onDateKey}
          onBlur={onDateBlur}
          onPointerDown={() => { typing.current = false }}
        >
          <DueDateField
            id={id('due')}
            inputRef={dueRef}
            value={due}
            invalid={dueInvalid}
            onChange={(value) => changeDate('due', value)}
            time={dates?.time ?? task.time ?? ''}
            timeRef={timeRef}
            timeInvalid={timeInvalid}
            onTimeChange={(value) => changeDate('time', value)}
            hasDay={task.due !== ''}
          />
          <div className="field">
            <label className="label" htmlFor={id('priority')}>
              {t('Priority')}
            </label>
            <PrioritySelect
              id={id('priority')}
              className="input"
              value={task.priority}
              onChange={(priority) => onPatch(() => ({ priority }))}
            />
          </div>
          <div className="field">
            <label className="label" htmlFor={id('category')}>
              {t('Category')}
            </label>
            <input
              id={id('category')}
              className="input"
              value={category.value}
              maxLength={LIMITS.category}
              onChange={(event) => {
                category.change(event.target.value)
                // A suggestion picked from the list is not typing: it saves at once.
                const { inputType } = event.nativeEvent as Partial<InputEvent>
                if (inputType === 'insertReplacementText' || (inputType === undefined && categories.includes(event.target.value))) {
                  category.commit()
                }
              }}
              onBlur={category.commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') category.commit()
                // Escape restores a typed Category; on an unchanged one it falls through and closes the panel.
                else if (event.key === 'Escape' && category.dirty) {
                  event.preventDefault()
                  category.restore()
                }
              }}
              list={id('categories')}
              autoComplete="off"
            />
            <datalist id={id('categories')}>
              {categories.map((option) => (
                <option key={option} value={option} />
              ))}
            </datalist>
          </div>
        </div>
        <StepsEditor
          idPrefix={prefix}
          steps={task.steps ?? []}
          onChange={(edit) => onPatch((current) => ({ steps: edit(current.steps ?? []) }))}
          saveOnLeave
          newText={newStep}
          onNewTextChange={setNewStep}
        />
        <div className="panel__actions">
          {canMove && (
            <Button
              onClick={() => {
                // The button goes once the task is due tomorrow.
                dueRef.current?.focus()
                onTomorrow()
              }}
            >
              {t('Move to tomorrow')}
            </Button>
          )}
          <Button variant="danger" onClick={onDelete}>
            {t('Delete')}
          </Button>
        </div>
      </fieldset>
    </section>
  )
}

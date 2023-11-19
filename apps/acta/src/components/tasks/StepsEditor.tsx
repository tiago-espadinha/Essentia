import { t } from '../../locale'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { Checkbox, ChevronDownIcon, ChevronUpIcon, CloseIcon, IconButton, PlusIcon } from '@essentia/ui'
import { appendStep, LIMITS, newId, type Step } from '../../domain/tasks'
import { useDraft } from '../../hooks/useDraft'

type Control = 'text' | 'up' | 'down' | 'delete'
/** Where focus goes once a change has rendered: a step's control, or the Add a step field. */
type FocusTarget = { stepId: string; control: Control } | 'add'

interface StepsEditorProps {
  /** Prefix for the field ids, unique per editor. */
  idPrefix: string
  steps: Step[]
  /** A change as an edit of the steps it is applied to, which may be newer than the ones shown. */
  onChange: (edit: (steps: Step[]) => Step[]) => void
  /** Saves as it goes, as the panel does: names on leaving the field, and so does Add a step. */
  saveOnLeave?: boolean
  /** What is typed in Add a step; the dialog adds it as a step when saved. */
  newText: string
  onNewTextChange: (text: string) => void
}

interface StepTextProps {
  inputRef: Ref<HTMLInputElement>
  saved: string
  live: boolean
  onSave: (text: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  label: string
  describedBy?: string
}

/** One step's name: saved per keystroke in the dialog's draft, else on leaving the field. */
function StepText({ inputRef, saved, live, onSave, onKeyDown, label, describedBy }: StepTextProps) {
  // A cleared name is not saved, so the old one comes back.
  const draft = useDraft(saved, (text) => { if (text.trim()) onSave(text) })
  return (
    <input
      ref={inputRef}
      className="input steps__text"
      value={draft.value}
      maxLength={LIMITS.step}
      onChange={(event) => (live ? onSave : draft.change)(event.target.value)}
      onBlur={draft.commit}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && draft.dirty) {
          event.preventDefault()
          draft.restore()
          return
        }
        if (event.key === 'Enter') draft.commit()
        onKeyDown(event)
      }}
      aria-label={label}
      aria-describedby={describedBy}
      autoComplete="off"
    />
  )
}

/**
 * A task's steps: tick, rename, move and delete each one, and add more.
 * Alt+ArrowUp/Down in a step's field moves it, and focus follows the step; after
 * a delete it goes to the next step, else the previous, else the Add a step field.
 */
export function StepsEditor({ idPrefix, steps, onChange, saveOnLeave = false, newText, onNewTextChange: setNewText }: StepsEditorProps) {
  const [full, setFull] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const addRef = useRef<HTMLInputElement>(null)
  // Add a step's text not yet added: what goes in if the panel goes.
  const unsent = useRef(newText)
  const controls = useRef(new Map<string, HTMLElement>())
  const pendingFocus = useRef<FocusTarget | null>(null)
  const hintId = `${idPrefix}-steps-hint`

  // React moves a reordered row's nodes, which drops focus; put it back once the change is on screen.
  useLayoutEffect(() => {
    const target = pendingFocus.current
    if (!target) return
    pendingFocus.current = null
    if (target === 'add') return addRef.current?.focus()
    const control = controls.current.get(`${target.stepId}:${target.control}`)
    // A move button that has just become unavailable (top or bottom) hands focus to the step's field.
    const usable = control instanceof HTMLButtonElement && control.disabled ? undefined : control
    ;(usable ?? controls.current.get(`${target.stepId}:text`))?.focus()
  })

  const register = (stepId: string, control: Control) => (element: HTMLElement | null) => {
    if (element) controls.current.set(`${stepId}:${control}`, element)
    else controls.current.delete(`${stepId}:${control}`)
  }

  function change(edit: (steps: Step[]) => Step[], focus: FocusTarget | null, message: string) {
    pendingFocus.current = focus
    setAnnouncement(message)
    onChange(edit)
  }

  /** `focus` is false when leaving the field adds the step: focus is already on its way. */
  function add(focus = true) {
    const text = newText.trim()
    if (!text) return
    if (steps.length >= LIMITS.steps) return setFull(true)
    setNewText('')
    unsent.current = ''
    const id = newId()
    change((current) => appendStep(current, text, id), focus ? 'add' : null, t('Added step {number}.', { number: steps.length + 1 }))
  }

  // Add a step's text, still unadded when the panel goes, is added then.
  const flush = useRef(() => {})
  useLayoutEffect(() => {
    unsent.current = newText
    flush.current = () => {
      const text = unsent.current
      if (saveOnLeave && text.trim()) onChange((current) => appendStep(current, text))
    }
  })
  useEffect(() => () => flush.current(), [])

  function update(id: string, patch: Partial<Step>) {
    onChange((current) => current.map((step) => (step.id === id ? { ...step, ...patch } : step)))
  }

  function move(index: number, by: -1 | 1, control: Control) {
    const to = index + by
    if (to < 0 || to >= steps.length) return
    const { id } = steps[index]
    change((current) => {
      const from = current.findIndex((step) => step.id === id)
      if (from === -1 || from + by < 0 || from + by >= current.length) return current
      return current.toSpliced(from, 1).toSpliced(from + by, 0, current[from])
    }, { stepId: id, control }, t('Moved to step {position} of {total}.', { position: to + 1, total: steps.length }))
  }

  function remove(index: number) {
    const { id } = steps[index]
    setFull(false)
    const neighbour = steps[index + 1] ?? steps[index - 1]
    change((current) => current.filter((step) => step.id !== id),
      neighbour ? { stepId: neighbour.id, control: 'text' } : 'add',
      t('Step deleted. {total} left.', { total: steps.length - 1 }))
  }

  function onStepKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault()
      move(index, event.key === 'ArrowUp' ? -1 : 1, 'text')
    } else if (event.key === 'Enter') {
      // Enter goes on to the next new step rather than saving the dialog.
      event.preventDefault()
      addRef.current?.focus()
    }
  }

  function onAddKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && saveOnLeave && newText) {
      event.preventDefault()
      unsent.current = ''
      return setNewText('')
    }
    if (event.key !== 'Enter') return
    event.preventDefault()
    add()
  }

  return (
    <fieldset className="steps">
      <legend className="label">{t('Steps')}</legend>
      {steps.length > 0 && (
        <ol className="steps__list">
          {steps.map((step, index) => {
            const number = index + 1
            return (
              <li key={step.id} className={step.done ? 'steps__item steps__item--done' : 'steps__item'}>
                <Checkbox
                  className="steps__check"
                  checked={step.done}
                  onChange={() => update(step.id, { done: !step.done })}
                  aria-label={t('Step {number} done', { number })}
                />
                <StepText
                  inputRef={register(step.id, 'text')}
                  saved={step.text}
                  live={!saveOnLeave}
                  onSave={(text) => update(step.id, { text })}
                  onKeyDown={(event) => onStepKey(event, index)}
                  label={t('Step {number}', { number })}
                  describedBy={steps.length > 1 ? hintId : undefined}
                />
                <IconButton
                  ref={register(step.id, 'up')}
                  className="steps__button"
                  label={t('Move step {number} up', { number })}
                  icon={<ChevronUpIcon />}
                  disabled={index === 0}
                  onClick={() => move(index, -1, 'up')}
                />
                <IconButton
                  ref={register(step.id, 'down')}
                  className="steps__button"
                  label={t('Move step {number} down', { number })}
                  icon={<ChevronDownIcon />}
                  disabled={index === steps.length - 1}
                  onClick={() => move(index, 1, 'down')}
                />
                <IconButton
                  ref={register(step.id, 'delete')}
                  className="steps__button"
                  label={t('Delete step {number}', { number })}
                  icon={<CloseIcon />}
                  onClick={() => remove(index)}
                />
              </li>
            )
          })}
        </ol>
      )}
      <div className="steps__add">
        <input
          ref={addRef}
          id={`${idPrefix}-new-step`}
          className="input"
          value={newText}
          maxLength={LIMITS.step}
          placeholder={t('Add a step')}
          aria-label={t('Add a step')}
          aria-invalid={full}
          aria-describedby={full ? `${idPrefix}-steps-full` : undefined}
          onChange={(event) => setNewText(event.target.value)}
          onKeyDown={onAddKey}
          onBlur={saveOnLeave ? () => add(false) : undefined}
          autoComplete="off"
        />
        {/* Pressing it keeps focus in the field, ready for the next step. */}
        <IconButton
          className="steps__button"
          label={t('Add step')}
          icon={<PlusIcon />}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => add()}
        />
      </div>
      {full && (
        <p id={`${idPrefix}-steps-full`} className="field-error">
          {t('A task holds up to {limit} steps.', { limit: LIMITS.steps })}
        </p>
      )}
      {steps.length > 1 && (
        <p id={hintId} className="steps__hint">
          {t('Alt + ↑ or ↓ in a step moves it.')}
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </fieldset>
  )
}

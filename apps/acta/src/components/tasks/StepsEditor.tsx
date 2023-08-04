import { t } from '../../locale'
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Checkbox, ChevronDownIcon, ChevronUpIcon, CloseIcon, IconButton, PlusIcon } from '@essentia/ui'
import { appendStep, LIMITS, type Step } from '../../domain/tasks'

type Control = 'text' | 'up' | 'down' | 'delete'
/** Where focus goes once a change has rendered: a step's control, or the Add a step field. */
type FocusTarget = { stepId: string; control: Control } | 'add'

interface StepsEditorProps {
  /** Prefix for the field ids, unique per dialog. */
  idPrefix: string
  steps: Step[]
  onChange: (steps: Step[]) => void
  /** What is typed in Add a step; the dialog adds it as a step when saved. */
  newText: string
  onNewTextChange: (text: string) => void
}

/**
 * The task dialog's steps: tick, rename, move and delete each one, and add more.
 * Alt+ArrowUp/Down in a step's field moves it, and focus follows the step; after
 * a delete it goes to the next step, else the previous, else the Add a step field.
 */
export function StepsEditor({ idPrefix, steps, onChange, newText, onNewTextChange: setNewText }: StepsEditorProps) {
  const [full, setFull] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const addRef = useRef<HTMLInputElement>(null)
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

  function change(next: Step[], focus: FocusTarget, message: string) {
    pendingFocus.current = focus
    setAnnouncement(message)
    onChange(next)
  }

  function add() {
    const text = newText.trim()
    if (!text) return
    if (steps.length >= LIMITS.steps) return setFull(true)
    setNewText('')
    change(appendStep(steps, text), 'add', t('Added step {number}.', { number: steps.length + 1 }))
  }

  function update(index: number, patch: Partial<Step>) {
    onChange(steps.map((step, at) => (at === index ? { ...step, ...patch } : step)))
  }

  function move(index: number, by: -1 | 1, control: Control) {
    const to = index + by
    if (to < 0 || to >= steps.length) return
    const next = steps.toSpliced(index, 1).toSpliced(to, 0, steps[index])
    change(next, { stepId: steps[index].id, control },
      t('Moved to step {position} of {total}.', { position: to + 1, total: steps.length }))
  }

  function remove(index: number) {
    const next = steps.toSpliced(index, 1)
    setFull(false)
    const neighbour = next[index] ?? next[index - 1]
    change(next, neighbour ? { stepId: neighbour.id, control: 'text' } : 'add',
      t('Step deleted. {total} left.', { total: next.length }))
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
                  onChange={() => update(index, { done: !step.done })}
                  aria-label={t('Step {number} done', { number })}
                />
                <input
                  ref={register(step.id, 'text')}
                  className="input steps__text"
                  value={step.text}
                  maxLength={LIMITS.step}
                  onChange={(event) => update(index, { text: event.target.value })}
                  onKeyDown={(event) => onStepKey(event, index)}
                  aria-label={t('Step {number}', { number })}
                  aria-describedby={steps.length > 1 ? hintId : undefined}
                  autoComplete="off"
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
          autoComplete="off"
        />
        <IconButton className="steps__button" label={t('Add step')} icon={<PlusIcon />} onClick={add} />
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

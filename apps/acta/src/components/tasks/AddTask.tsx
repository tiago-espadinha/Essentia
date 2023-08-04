import { t } from '../../locale'
import { useRef, useState, type FormEvent, type RefObject } from 'react'
import { ChevronRightIcon, HashtagChip, HashtagInput, parseHashtag, PlusIcon } from '@essentia/ui'
import { DEFAULT_CATEGORY, formatDue, LIMITS, PRIORITY_LABELS, resolveCategory, type Priority } from '../../domain/tasks'
import { DueDateField } from './DueDateField'
import { PrioritySelect } from './PrioritySelect'

interface AddTaskProps {
  inputRef: RefObject<HTMLInputElement | null>
  /** Categories in use, offered as suggestions. */
  categories: string[]
  /** The due day a task gets when none is chosen: today in the Today list. */
  defaultDue: string
  placeholder: string
  onAdd: (text: string, due: string, priority: Priority, category: string, time: string) => void
}

export function AddTask({ inputRef, categories, defaultDue, placeholder, onAdd }: AddTaskProps) {
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [time, setTime] = useState('')
  const [dueOpen, setDueOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [priority, setPriority] = useState<Priority>('none')
  const [category, setCategory] = useState('')
  const [dueInvalid, setDueInvalid] = useState(false)
  const [timeInvalid, setTimeInvalid] = useState(false)
  const dueRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLInputElement>(null)
  // Counts refused submits; each one remounts the alert so it is announced again.
  const [refusals, setRefusals] = useState(0)
  const invalid = refusals > 0
  // A '#name' word files the task under that category, over the Category field.
  const parsed = parseHashtag(text, LIMITS.category)

  // The day a time belongs to: the one chosen, else the list's own (Today).
  const day = due || defaultDue
  const timed = day !== '' && time !== ''
  // What the closed options hold, so a chosen option is not forgotten.
  const summary = [
    (due || timed) && t('Due {date}', { date: timed ? `${formatDue(day)} ${time}` : formatDue(due) }),
    priority !== 'none' && t(PRIORITY_LABELS[priority]),
    category.trim(),
  ].filter(Boolean).join(' · ')

  function submit(event: FormEvent) {
    event.preventDefault()
    const dueInput = dueRef.current
    const timeInput = timeRef.current
    if (!parsed.text.trim()) {
      setRefusals(refusals + 1)
      inputRef.current?.focus()
      return
    }
    // The field is unmounted while the toggle is closed, so only an open one can hold a partial date.
    if (dueInput?.validity.badInput) {
      setDueInvalid(true)
      dueInput.focus()
      return
    }
    if (timeInput?.validity.badInput) {
      setTimeInvalid(true)
      timeInput.focus()
      return
    }
    onAdd(parsed.text, day, priority, parsed.tag ?? category, timed ? time : '')
    setText('')
    setDue('')
    setTime('')
    setPriority('none')
    setCategory('')
    setDueOpen(false)
    setDueInvalid(false)
    setTimeInvalid(false)
    setOptionsOpen(false)
    setRefusals(0)
    inputRef.current?.focus()
  }

  return (
    <form className="add" onSubmit={submit} noValidate>
      <label className="visually-hidden" htmlFor="add-task">
        {t("New task")}
      </label>
      <div className="ui-field add__field">
        <PlusIcon />
        <HashtagInput
          inputRef={inputRef}
          id="add-task"
          className="ui-field__input add__input"
          value={text}
          maxLength={LIMITS.text}
          categories={categories}
          maxTag={LIMITS.category}
          onValueChange={(value) => {
            setText(value)
            setRefusals(0)
          }}
          placeholder={placeholder}
          autoComplete="off"
          aria-invalid={invalid}
          aria-describedby={invalid ? 'add-task-error' : undefined}
        />
        <kbd className="add__key" aria-hidden="true">Enter</kbd>
        {/* Enter adds; with more than one field in the form it needs a submit button to do so. */}
        <button type="submit" hidden>
          {t('Add task')}
        </button>
      </div>
      <HashtagChip category={parsed.tag === null ? null : resolveCategory(parsed.tag, categories)} />
      {invalid && (
        <p key={refusals} id="add-task-error" className="field-error" role="alert">
          {t("Write something first.")}
        </p>
      )}
      <button
        type="button"
        className="add__options-toggle"
        aria-expanded={optionsOpen}
        aria-controls="add-options"
        onClick={() => setOptionsOpen(!optionsOpen)}
      >
        <ChevronRightIcon />
        {t('Options')}
        {summary && <span className="add__summary">{summary}</span>}
      </button>
      {/* Hidden, not unmounted, so a chosen option stays while the panel is closed. */}
      <div id="add-options" className="add__options" hidden={!optionsOpen}>
        <button
          type="button"
          className="add__due-toggle"
          aria-expanded={dueOpen}
          aria-controls={dueOpen ? 'add-due' : undefined}
          onClick={() => {
            // Closing drops any partial entry with the field, so its error goes too.
            setDueOpen(!dueOpen)
            setDueInvalid(false)
            setTimeInvalid(false)
          }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.25" />
            <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
          {due || timed ? (
            <span>
              {t('Due ')}
              <time dateTime={day}>{formatDue(day)}</time>
              {timed && <> <time dateTime={`${day}T${time}`}>{time}</time></>}
            </span>
          ) : (
            t('Add due date')
          )}
        </button>
        <div className={`add__priority${priority === 'none' ? '' : ' add__priority--set'}`}>
          <label htmlFor="add-priority">{t('Priority')}</label>
          <PrioritySelect id="add-priority" className="add__priority-select" value={priority} onChange={setPriority} />
        </div>
        <div className={`add__category${category.trim() ? ' add__category--set' : ''}`}>
          <label htmlFor="add-category">{t('Category')}</label>
          <input
            id="add-category"
            className="add__category-input"
            value={category}
            maxLength={LIMITS.category}
            placeholder={DEFAULT_CATEGORY}
            list="add-categories"
            autoComplete="off"
            onChange={(event) => setCategory(event.target.value)}
          />
          <datalist id="add-categories">
            {categories.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
        {dueOpen && (
          <div id="add-due" className="add__due">
            <DueDateField
              id="add-due-date"
              inputRef={dueRef}
              value={due}
              invalid={dueInvalid}
              onChange={(value) => {
                setDue(value)
                setDueInvalid(false)
              }}
              time={time}
              timeRef={timeRef}
              timeInvalid={timeInvalid}
              onTimeChange={(value) => {
                setTime(value)
                setTimeInvalid(false)
              }}
              hasDay={day !== ''}
            />
          </div>
        )}
      </div>
    </form>
  )
}

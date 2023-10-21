import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronUpIcon } from '@essentia/ui'
import { t } from '../../locale'
import { stepTime, withPart, type TimePart } from '../../domain/reminders'

const HOLD_DELAY = 450
const HOLD_INTERVAL = 110

interface TimeSteppersProps {
  id: string
  /** 'HH:MM'. */
  value: string
  onChange: (value: string) => void
}

/** A time of day as two figures, each stepped with arrows or typed over. */
export function TimeSteppers({ id, value, onChange }: TimeSteppersProps) {
  return (
    <div id={id} className="time-steps" role="group" aria-label={t('Choose a time')}>
      <TimeStepper id={`${id}-hour`} part="hour" name={t('Hour')} later={t('One hour later')} earlier={t('One hour earlier')} value={value} onChange={onChange} />
      <span className="time-steps__colon" aria-hidden="true">:</span>
      <TimeStepper id={`${id}-minute`} part="minute" name={t('Minute')} later={t('Five minutes later')} earlier={t('Five minutes earlier')} value={value} onChange={onChange} />
      <span className="visually-hidden" role="status">{value}</span>
    </div>
  )
}

interface TimeStepperProps extends TimeSteppersProps {
  part: TimePart
  name: string
  later: string
  earlier: string
}

function TimeStepper({ id, part, name, later, earlier, value, onChange }: TimeStepperProps) {
  // What is being typed, so a first digit is not padded under the caret.
  const [draft, setDraft] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const digits = value.split(':')[part === 'hour' ? 0 : 1]
  const max = part === 'hour' ? 23 : 59

  // A stepped figure stays selected, so the next digit replaces it.
  useEffect(() => {
    if (draft === null && document.activeElement === inputRef.current) inputRef.current?.select()
  }, [draft, value])

  function step(direction: 1 | -1) {
    setDraft(null)
    onChange(stepTime(value, part, direction))
  }

  // A digit the clock cannot hold is not taken; an emptied figure keeps its last time.
  function typeDigits(text: string) {
    if (!/^\d{0,2}$/.test(text) || Number(text) > max) return
    setDraft(text)
    if (text) onChange(withPart(value, part, Number(text)))
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    step(event.key === 'ArrowUp' ? 1 : -1)
  }

  return (
    <div className="time-steps__part">
      <HoldButton label={later} onStep={() => step(1)}><ChevronUpIcon /></HoldButton>
      <input
        ref={inputRef}
        id={id}
        className="time-steps__figure"
        inputMode="numeric"
        autoComplete="off"
        role="spinbutton"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Number(digits)}
        value={draft ?? digits}
        onFocus={(event) => event.target.select()}
        onClick={(event) => event.currentTarget.select()}
        onChange={(event) => typeDigits(event.target.value)}
        onBlur={() => setDraft(null)}
        onKeyDown={onKeyDown}
      />
      <HoldButton label={earlier} onStep={() => step(-1)}><ChevronDownIcon /></HoldButton>
    </div>
  )
}

/** Steps once on a click, and keeps stepping while held. */
function HoldButton({ label, onStep, children }: { label: string; onStep: () => void; children: ReactNode }) {
  const timer = useRef<number>(undefined)
  const held = useRef(false)
  const latestStep = useRef(onStep)
  useEffect(() => { latestStep.current = onStep })
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function repeat() {
    held.current = true
    latestStep.current()
    timer.current = window.setTimeout(repeat, HOLD_INTERVAL)
  }
  function press(event: PointerEvent) {
    if (event.button !== 0) return
    held.current = false
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(repeat, HOLD_DELAY)
  }
  const release = () => window.clearTimeout(timer.current)

  return (
    <button
      type="button"
      className="habit__step"
      aria-label={label}
      onPointerDown={press}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      // The click that ends a hold is not another step; a keyboard click has no detail.
      onClick={(event) => { if (!held.current || event.detail === 0) onStep() }}
    >
      {children}
    </button>
  )
}

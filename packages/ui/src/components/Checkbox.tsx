import { useId, useRef, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type Ref } from 'react'
import { useInk } from '../hooks/useInk'
import '../ui.css'

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** 18 px inside running text; rows use the 24 px box. */
  inline?: boolean
  /**
   * Share of an amount's goal logged today, 0 to 1: above 0 and short of being
   * checked, accent hatching rises from the bottom. Decorative: the caller's name
   * states the amount.
   */
  progress?: number
  /** Names what is ticked, for a box that moves to another list as it is ticked; the id does when there is one. */
  inkKey?: string
  ref?: Ref<HTMLInputElement>
}

// Four sketched strokes that overshoot the corners, and a tick that leaves the box, in three hands.
const BOX = 'M4.4 4.9C9.9 4.3 16.6 4.7 23.4 4.3M23.5 4.2C23.9 10.6 23.5 17.1 23.9 23.5M23.8 23.6C17.3 24 10.8 23.4 4.3 23.8M4.2 23.9C3.9 17.4 4.5 11.1 4.5 4.8'
const TICKS = [
  'M7.6 14.8C9.2 16 10.6 17.8 11.9 20.2C14.6 14.3 18.6 8.7 25.8 2.9',
  'M7 13.9C8.9 15.6 10.4 17.4 11.4 19.8C13.6 14.6 17.4 9.4 24.6 3.6',
  'M8.2 15.4C9.6 16.4 11.1 18.2 12.2 20.6C15.2 13.8 19.6 8 26.4 3.8',
]

const CROSS = 'M9 9C12 12.4 15.4 15.6 19 19.4M18.8 8.8C15.6 12.4 12.4 15.6 8.8 19.2'

/** Always the same tick for the same thing. */
const tickFor = (key: string) => TICKS[[...key].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TICKS.length]

/** Ticked is 1; part of an amount stays below it, even past a goal that is not met. */
const inkValue = (checked: boolean | undefined, progress: number) => (checked ? 1 : Math.min(Math.max(progress, 0), 0.99))

/**
 * A native checkbox drawn by hand: the box in the line colour, accent when done,
 * with an accent tick and no fill, or accent hatching for part of an amount. The caller names it (aria-label or a
 * <label htmlFor>); the wrapping label only widens the touch target to 44 px on
 * phone and adds nothing to the name.
 */
export function Checkbox({ inline = false, progress = 0, inkKey, className, ref, ...props }: CheckboxProps) {
  const ownKey = useId()
  const key = inkKey ?? props.id ?? ownKey
  const box = useRef<HTMLLabelElement>(null)
  useInk(box, key, inkValue(props.checked, progress))
  const partial = !props.checked && progress > 0
  return (
    <label ref={box} className={['ui-checkbox', inline && 'ui-checkbox--inline', partial && 'ui-checkbox--partial', className].filter(Boolean).join(' ')}>
      <input ref={ref} {...props} type="checkbox" className="ui-checkbox__input" />
      <Drawing partial={partial} progress={progress} tick={tickFor(key)} />
    </label>
  )
}

type CheckButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  /** Draws the tick, as a checked Checkbox does. */
  checked: boolean
  /** As Checkbox's progress: hatching for part of an amount, when not checked. */
  progress?: number
}

/**
 * The same 24 px drawn box as a button, for a box that opens something (an amount
 * dialog) instead of toggling. The caller names it and states the amount.
 */
export function CheckButton({ checked, progress = 0, className, ...props }: CheckButtonProps) {
  const ownKey = useId()
  const key = props.id ?? ownKey
  const box = useRef<HTMLSpanElement>(null)
  useInk(box, key, inkValue(checked, progress))
  const partial = !checked && progress > 0
  const classes = ['ui-checkbox', checked && 'ui-checkbox--checked', partial && 'ui-checkbox--partial', className]
  return (
    <span ref={box} className={classes.filter(Boolean).join(' ')}>
      <button {...props} type="button" className="ui-checkbox__input" />
      <Drawing partial={partial} progress={progress} tick={tickFor(key)} />
    </span>
  )
}

function Drawing({ partial, progress, tick }: { partial: boolean; progress: number; tick: string }) {
  return (
    <>
      {partial && <span className="ui-checkbox__fill" style={{ '--checkbox-progress': Math.min(progress, 1) } as CSSProperties} />}
      <svg className="ui-checkbox__mark" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={BOX} strokeWidth="1.5" />
        <path className="ui-checkbox__tick" d={tick} pathLength={1} strokeWidth="2.4" />
      </svg>
    </>
  )
}

/**
 * The drawn box alone, for a picture of a list: it takes no input, has no name and
 * never moves. `name` picks the tick's hand, as a Checkbox's id does.
 */
export function BoxDrawing({ mark, name = '' }: { mark?: 'tick' | 'cross'; name?: string }) {
  return (
    <svg className={mark === 'tick' ? 'ui-box-drawing ui-box-drawing--ticked' : 'ui-box-drawing'} viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={BOX} strokeWidth="1.5" />
      {mark === 'tick' && <path d={tickFor(name)} strokeWidth="2.4" />}
      {mark === 'cross' && <path className="ui-box-drawing__cross" d={CROSS} strokeWidth="1.7" />}
    </svg>
  )
}

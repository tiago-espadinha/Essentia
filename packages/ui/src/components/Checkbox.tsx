import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, Ref } from 'react'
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
  ref?: Ref<HTMLInputElement>
}

// Four sketched strokes that overshoot the corners, and a tick that leaves the box.
const BOX = 'M4.4 4.9C9.9 4.3 16.6 4.7 23.4 4.3M23.5 4.2C23.9 10.6 23.5 17.1 23.9 23.5M23.8 23.6C17.3 24 10.8 23.4 4.3 23.8M4.2 23.9C3.9 17.4 4.5 11.1 4.5 4.8'
const TICK = 'M7.6 14.8C9.2 16 10.6 17.8 11.9 20.2C14.6 14.3 18.6 8.7 25.8 2.9'

/**
 * A native checkbox drawn by hand: the box in the line colour, accent when done,
 * with an accent tick and no fill, or accent hatching for part of an amount. The caller names it (aria-label or a
 * <label htmlFor>); the wrapping label only widens the touch target to 44 px on
 * phone and adds nothing to the name.
 */
export function Checkbox({ inline = false, progress = 0, className, ref, ...props }: CheckboxProps) {
  const partial = !props.checked && progress > 0
  return (
    <label className={['ui-checkbox', inline && 'ui-checkbox--inline', partial && 'ui-checkbox--partial', className].filter(Boolean).join(' ')}>
      <input ref={ref} {...props} type="checkbox" className="ui-checkbox__input" />
      <Drawing partial={partial} progress={progress} />
    </label>
  )
}

type CheckButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  /** Draws the tick, as a checked Checkbox does. */
  checked: boolean
  /** As Checkbox's progress: hatching for part of an amount, when not checked. */
  progress?: number
  ref?: Ref<HTMLButtonElement>
}

/**
 * The same 24 px drawn box as a button, for a box that opens something (an amount
 * field) instead of toggling. The caller names it and states the amount.
 */
export function CheckButton({ checked, progress = 0, className, ref, ...props }: CheckButtonProps) {
  const partial = !checked && progress > 0
  const classes = ['ui-checkbox', checked && 'ui-checkbox--checked', partial && 'ui-checkbox--partial', className]
  return (
    <span className={classes.filter(Boolean).join(' ')}>
      <button ref={ref} {...props} type="button" className="ui-checkbox__input" />
      <Drawing partial={partial} progress={progress} />
    </span>
  )
}

function Drawing({ partial, progress }: { partial: boolean; progress: number }) {
  return (
    <>
      {partial && <span className="ui-checkbox__fill" style={{ '--checkbox-progress': Math.min(progress, 1) } as CSSProperties} />}
      <svg className="ui-checkbox__mark" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={BOX} strokeWidth="1.5" />
        <path className="ui-checkbox__tick" d={TICK} strokeWidth="2.4" />
      </svg>
    </>
  )
}

import type { InputHTMLAttributes, Ref } from 'react'
import '../ui.css'

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** 18 px inside running text; rows use the 24 px box. */
  inline?: boolean
  ref?: Ref<HTMLInputElement>
}

// Four sketched strokes that overshoot the corners, and a tick that leaves the box.
const BOX = 'M4.4 4.9C9.9 4.3 16.6 4.7 23.4 4.3M23.5 4.2C23.9 10.6 23.5 17.1 23.9 23.5M23.8 23.6C17.3 24 10.8 23.4 4.3 23.8M4.2 23.9C3.9 17.4 4.5 11.1 4.5 4.8'
const TICK = 'M7.6 14.8C9.2 16 10.6 17.8 11.9 20.2C14.6 14.3 18.6 8.7 25.8 2.9'

/**
 * A native checkbox drawn by hand: the box in the line colour, accent when done,
 * with an accent tick and no fill. The caller names it (aria-label or a
 * <label htmlFor>); the wrapping label only widens the touch target to 44 px on
 * phone and adds nothing to the name.
 */
export function Checkbox({ inline = false, className, ref, ...props }: CheckboxProps) {
  return (
    <label className={['ui-checkbox', inline && 'ui-checkbox--inline', className].filter(Boolean).join(' ')}>
      <input ref={ref} {...props} type="checkbox" className="ui-checkbox__input" />
      <svg className="ui-checkbox__mark" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={BOX} strokeWidth="1.5" />
        <path className="ui-checkbox__tick" d={TICK} strokeWidth="2.4" />
      </svg>
    </label>
  )
}

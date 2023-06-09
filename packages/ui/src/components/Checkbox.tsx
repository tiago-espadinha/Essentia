import type { InputHTMLAttributes, Ref } from 'react'
import { TickIcon } from './icons'
import '../ui.css'

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  /** 16 px inside running text; rows use 18 px. Phones draw 20 px. */
  inline?: boolean
  ref?: Ref<HTMLInputElement>
}

/**
 * A native checkbox drawn with radius 4 and, when done, an accent fill with a tick.
 * The caller names it (aria-label or a <label htmlFor>); the wrapping label only
 * widens the touch target to 44 px on phone and adds nothing to the name.
 */
export function Checkbox({ inline = false, className, ref, ...props }: CheckboxProps) {
  return (
    <label className={['ui-checkbox', inline && 'ui-checkbox--inline', className].filter(Boolean).join(' ')}>
      <input ref={ref} {...props} type="checkbox" className="ui-checkbox__input" />
      <TickIcon />
    </label>
  )
}

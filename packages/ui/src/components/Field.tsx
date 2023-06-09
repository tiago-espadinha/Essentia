import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import '../ui.css'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  /** A 16 px line icon at the start of the box (search, quick add). */
  icon: ReactNode
  ref?: Ref<HTMLInputElement>
}

/**
 * One bordered box with a leading icon around a native input. The caller names
 * the input, with a <label htmlFor> or aria-label, so a visible label stays possible.
 */
export function Field({ icon, className, ref, ...props }: FieldProps) {
  return (
    <div className={['ui-field', className].filter(Boolean).join(' ')}>
      {icon}
      <input ref={ref} {...props} className="ui-field__input" />
    </div>
  )
}

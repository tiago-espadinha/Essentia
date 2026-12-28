import type { ButtonHTMLAttributes } from 'react'
import '../ui.css'

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & (
  /** On = ink fill with sand text; announced as a pressed toggle. */
  | { pressed: boolean; applied?: never }
  /** A filter in use, shown on: a plain button that removes it, so it is no toggle. */
  | { applied: true; pressed?: never }
)

/** A 32 px toggle filter (Folio tags, category filters); 44 px hit area on phone. */
export function Chip({ pressed, applied, className, type = 'button', ...props }: ChipProps) {
  return <button {...props} type={type} aria-pressed={pressed} className={['ui-chip', applied && 'ui-chip--applied', className].filter(Boolean).join(' ')} />
}

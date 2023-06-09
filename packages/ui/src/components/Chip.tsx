import type { ButtonHTMLAttributes } from 'react'
import '../ui.css'

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'> & {
  /** On = ink fill with sand text; announced as a pressed toggle. */
  pressed: boolean
}

/** A 32 px toggle filter (Folio tags, category filters); 44 px hit area on phone. */
export function Chip({ pressed, className, type = 'button', ...props }: ChipProps) {
  return <button {...props} type={type} aria-pressed={pressed} className={['ui-chip', className].filter(Boolean).join(' ')} />
}

import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import '../ui.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * Primary is the screen's one filled accent action; danger is a text-weight destructive action,
   * danger-outline one that opens a confirmation and danger-fill the irreversible confirm itself.
   */
  variant?: 'primary' | 'secondary' | 'text' | 'danger' | 'danger-outline' | 'danger-fill'
  /** A line icon before the label. */
  icon?: ReactNode
}

export function Button({ variant = 'secondary', icon, className, type = 'button', children, ...props }: ButtonProps) {
  return (
    <button {...props} type={type} className={['ui-button', `ui-button--${variant}`, className].filter(Boolean).join(' ')}>
      {icon}
      {children}
    </button>
  )
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** The accessible name, also shown as the tooltip. */
  label: string
  icon: ReactNode
  /** For callers that move focus to the button. */
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ label, icon, className, type = 'button', ...props }: IconButtonProps) {
  return (
    <button {...props} type={type} title={props.title ?? label} className={['ui-icon-button', className].filter(Boolean).join(' ')}>
      {icon}
      <span className="visually-hidden">{label}</span>
    </button>
  )
}

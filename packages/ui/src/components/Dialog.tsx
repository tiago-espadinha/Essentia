import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './Button'
import { BackIcon, CloseIcon } from './icons'
import '../ui.css'

interface DialogProps {
  title: string
  titleId: string
  /** Gets focus back on close; looked up then, since the opener may have re-rendered. */
  returnFocusId: string
  /** Without it the dialog asks a question that must be answered: no close button, Esc or backdrop. */
  onClose?: () => void
  children: ReactNode
  /** The action row: a danger action first sits on the left, Cancel and the primary on the right. */
  footer?: ReactNode
  /** A full-height panel from the right (full screen on phones) instead of a centred dialog. */
  sheet?: boolean
  /** A small dialog centred at every width, phones included: no close button or grip, so its footer needs a Cancel. */
  centred?: boolean
  /** A sub-view's way back, drawn before the title. */
  back?: { label: string; onClick: () => void }
  /** Start on the [data-autofocus] control even when a text field comes first, so a phone keeps its keyboard down. */
  focusMarked?: boolean
}

/**
 * A modal on the native <dialog>: the browser traps focus, makes the page inert
 * and closes on Esc. Opened on mount; focus goes back on unmount.
 */
export function Dialog({ title, titleId, returnFocusId, onClose, children, footer, sheet = false, centred = false, back, focusMarked = false }: DialogProps) {
  useLocale()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    // A form dialog starts in its first field rather than on the close button; a question, on its marked answer;
    // a radio group, as the browser's Tab does, on its checked option.
    const marked = focusMarked ? dialog.querySelector<HTMLElement>('[data-autofocus]') : null
    ;(marked ?? dialog.querySelector<HTMLElement>('input:not([type="radio"]:not(:checked)), select, textarea, [data-autofocus]'))?.focus()
    return () => document.getElementById(returnFocusId)?.focus()
  }, [returnFocusId, focusMarked])

  // A phone's keyboard covers the page without resizing it, so a centred dialog centres in what is left in view.
  useEffect(() => {
    const view = window.visualViewport
    if (!centred || !view) return
    const { style } = ref.current!
    function fit() {
      // Zoomed in, the visible part is only where the reader is looking.
      const zoomed = view!.scale > 1
      style.top = zoomed ? '' : `${view!.offsetTop}px`
      style.bottom = zoomed ? '' : `${Math.max(0, document.documentElement.clientHeight - view!.offsetTop - view!.height)}px`
      // Taller than what is left, it scrolls instead of losing its title or footer.
      style.maxHeight = zoomed ? '' : `calc(${view!.height}px - 2 * var(--space-4))`
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', fit)
      view.removeEventListener('scroll', fit)
    }
  }, [centred])

  return (
    <dialog
      ref={ref}
      // A question has no grip on phone: it cannot be dismissed.
      className={['ui-dialog', !onClose && 'ui-dialog--question', sheet && 'ui-dialog--sheet', centred && 'ui-dialog--centred'].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('*')].filter(control => control.matches('button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'))
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }}
      // Chrome lets a repeated Esc through even when cancel is refused; a question then reopens.
      // React bubbles close from a dialog nested inside this one; only its own counts.
      onClose={(event) => {
        if (event.target !== event.currentTarget) return
        if (onClose) onClose()
        else ref.current?.showModal()
      }}
      onCancel={(event) => {
        if (!onClose) event.preventDefault()
      }}
      // A click on the backdrop lands on the dialog itself, outside its panel.
      onClick={(event) => {
        if (event.target === ref.current) onClose?.()
      }}
    >
      <div className="ui-dialog__panel">
        <div className="ui-dialog__header">
          {back && <IconButton label={back.label} icon={<BackIcon />} className="ui-dialog__back" onClick={back.onClick} />}
          {/* Focusable from script only, so a sheet's sub-view can announce itself by its heading. */}
          <h2 id={titleId} className="ui-dialog__title" tabIndex={-1}>
            {title}
          </h2>
          {onClose && !centred && <IconButton label={t('Close')} icon={<CloseIcon />} className="ui-dialog__close" onClick={onClose} />}
        </div>
        {children}
        {footer && <div className="ui-dialog__footer">{footer}</div>}
      </div>
    </dialog>
  )
}

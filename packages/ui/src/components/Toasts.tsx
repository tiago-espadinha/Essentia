import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import '../ui.css'

export const TOAST_MS = 5000

interface ToastProps {
  text: string
  actionLabel: string
  onAction: () => void
  onClose: () => void
}

/** Closes itself after 5 s; the clock waits while the pointer is over it or focus is inside, and restarts when both end. */
export function Toast({ text, actionLabel, onAction, onClose }: ToastProps) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const close = useEffectEvent(onClose)

  useEffect(() => {
    if (hovered || focused) return
    const timer = window.setTimeout(() => close(), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [hovered, focused])

  return (
    <div
      className="toast"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
    >
      <span className="toast__text">{text}</span>
      <button type="button" className="bar-action" onClick={onAction}>{actionLabel}</button>
    </div>
  )
}

/** Stays mounted so screen readers hear each toast as it arrives; it never takes focus. */
export function Toasts({ children }: { children: ReactNode }) {
  return <div className="toasts" role="status">{children}</div>
}


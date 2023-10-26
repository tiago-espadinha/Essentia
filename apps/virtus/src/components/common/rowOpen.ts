import type { MouseEvent } from 'react'

/** What a row click leaves alone: the controls in it, which do their own thing, and a dialog one of them opened. */
const CONTROLS = 'button, input, label, select, textarea, a, dialog'

/** True when a drag selected text, on the page or inside a field (which the page's selection leaves out). */
function selecting() {
  const field = document.activeElement
  if (field instanceof HTMLInputElement && field.selectionStart !== field.selectionEnd) return true
  return window.getSelection()?.isCollapsed === false
}

/**
 * Opens a habit's page from a click on its row. A click on a control does not open it, nor
 * one on `around` (the gaps around a control, so a near miss does not leave the view),
 * nor the end of a drag that selected text.
 */
export function openFromRow(event: MouseEvent, open: () => void, around?: string) {
  if (selecting()) return
  if ((event.target as Element).closest(around ? `${CONTROLS}, ${around}` : CONTROLS)) return
  open()
}

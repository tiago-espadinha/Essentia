import { useEffect } from 'react'

/** Space kept between the line being typed and what is under it. */
const CLEARANCE = 8

/** Where the line being typed ends, on screen. */
function caretBottom(field: HTMLElement): number | null {
  if (field instanceof HTMLTextAreaElement) {
    // A textarea has no range to measure, so a copy holding the text up to the caret is.
    const copy = field.cloneNode() as HTMLTextAreaElement
    copy.removeAttribute('id')
    copy.value = field.value.slice(0, field.selectionEnd)
    Object.assign(copy.style, { position: 'absolute', visibility: 'hidden', width: `${field.offsetWidth}px`, height: '0', minHeight: '0', fieldSizing: 'fixed' })
    field.after(copy)
    const height = copy.scrollHeight
    copy.remove()
    return field.getBoundingClientRect().top + Math.min(height - field.scrollTop, field.clientHeight)
  }
  const selection = window.getSelection()
  const node = selection?.focusNode
  if (!node || !field.contains(node)) return null
  const range = document.createRange()
  range.setStart(node, selection.focusOffset)
  const rect = range.getBoundingClientRect?.()
  if (rect?.height) return rect.bottom
  // A caret on an empty line has no box of its own; the line at it does.
  const at = node.childNodes[selection.focusOffset] ?? node
  return (at instanceof Element ? at : at.parentElement)?.getBoundingClientRect().bottom ?? null
}

/**
 * While `active`, gives the page the part of the screen in view as --view-top
 * and --view-height. A phone's keyboard covers the page without resizing it, so
 * folio.css fits the note to these, and the line being typed is scrolled back in.
 */
export function useKeyboardViewport(active: boolean) {
  useEffect(() => {
    const view = window.visualViewport
    if (!active || !view) return
    const { style } = document.documentElement
    const clear = () => {
      style.removeProperty('--view-top')
      style.removeProperty('--view-height')
    }
    let height = view.height
    function fit() {
      // Zoomed in, the part in view is only where the reader is looking. The
      // margin covers the rounding left after zooming back out.
      if (view!.scale > 1.01) return clear()
      style.setProperty('--view-top', `${view!.offsetTop}px`)
      style.setProperty('--view-height', `${view!.height}px`)
    }
    function resized() {
      // Only a keyboard opening takes room from the line being typed; on closing,
      // the reader stays where they scrolled to.
      const shrank = view!.height < height
      height = view!.height
      fit()
      const field = document.activeElement
      if (!shrank || !(field instanceof HTMLTextAreaElement || (field instanceof HTMLElement && field.getAttribute('contenteditable') === 'true'))) return
      const scroller = field.closest('.pane__body')
      const bottom = scroller && caretBottom(field)
      if (!scroller || bottom === null) return
      const hidden = bottom + CLEARANCE - scroller.getBoundingClientRect().bottom
      if (hidden > 0) scroller.scrollTop += hidden
    }
    fit()
    view.addEventListener('resize', resized)
    view.addEventListener('scroll', fit)
    return () => {
      view.removeEventListener('resize', resized)
      view.removeEventListener('scroll', fit)
      clear()
    }
  }, [active])
}

import { useEffect, useLayoutEffect, useRef } from 'react'

const MARK = 'folioNote'
const marked = () => history.state?.[MARK] === true
function push() {
  // Set before pushing, so the list's entry keeps it: focusing the note's row
  // then decides the scroll, not the position saved while the note was open.
  history.scrollRestoration = 'manual'
  history.pushState({ [MARK]: true }, '')
}

/**
 * Holds one history entry while `open`, so the browser's Back closes what is
 * open and Forward reopens it. `onMove` hears where those two have led.
 */
export function useBackEntry(open: boolean, onMove: (open: boolean) => void) {
  const latest = useRef({ open, onMove })
  useLayoutEffect(() => {
    latest.current = { open, onMove }
  })
  // Its own step back is on the way, so it is neither asked for twice nor reported.
  const leaving = useRef(false)

  useEffect(() => {
    if (leaving.current) return
    if (open && !marked()) push()
    else if (!open && marked()) {
      leaving.current = true
      history.back()
    }
  }, [open])

  useEffect(() => {
    function moved() {
      if (!leaving.current) return latest.current.onMove(marked())
      leaving.current = false
      // Opened again before the step back arrived.
      if (latest.current.open && !marked()) push()
    }
    window.addEventListener('popstate', moved)
    return () => window.removeEventListener('popstate', moved)
  }, [])
}

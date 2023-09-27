import { VIEW_LABELS, type View } from '../domain/views'

export const OPEN_ON_KEY = 'essentia-virtus-open-on'
export const LAST_VIEW_KEY = 'essentia-virtus-last-view'

export type OpenOn = View | 'last'

export const OPEN_ON_CHOICES: readonly OpenOn[] = [...(Object.keys(VIEW_LABELS) as View[]), 'last']

const isView = (value: unknown): value is View => typeof value === 'string' && Object.hasOwn(VIEW_LABELS, value)
const isOpenOn = (value: unknown): value is OpenOn => value === 'last' || isView(value)

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** The saved choice; anything unknown or unreadable is Today. */
export function readOpenOn(): OpenOn {
  const value = read(OPEN_ON_KEY)
  return isOpenOn(value) ? value : 'today'
}

/** Saves the choice for this browser. False when the browser would not keep it. */
export const setOpenOn = (value: OpenOn): boolean => write(OPEN_ON_KEY, value)

/** Remembers the view on screen, for "Last view used". */
export function rememberView(view: View): void {
  write(LAST_VIEW_KEY, view)
}

export function startView(): View {
  const choice = readOpenOn()
  if (choice !== 'last') return choice
  const last = read(LAST_VIEW_KEY)
  return isView(last) ? last : 'today'
}

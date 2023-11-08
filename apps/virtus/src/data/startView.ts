import { readDevice, writeDevice } from './device'
import { VIEW_LABELS, type View } from '../domain/views'

export const OPEN_ON_KEY = 'essentia-virtus-open-on'
export const LAST_VIEW_KEY = 'essentia-virtus-last-view'

export type OpenOn = View | 'last'

export const OPEN_ON_CHOICES: readonly OpenOn[] = [...(Object.keys(VIEW_LABELS) as View[]), 'last']

const isView = (value: unknown): value is View => typeof value === 'string' && Object.hasOwn(VIEW_LABELS, value)
const isOpenOn = (value: unknown): value is OpenOn => value === 'last' || isView(value)

/** The saved choice; anything unknown or unreadable is Today. */
export function readOpenOn(): OpenOn {
  const value = readDevice(OPEN_ON_KEY)
  return isOpenOn(value) ? value : 'today'
}

/** Saves the choice for this browser. False when the browser would not keep it. */
export const setOpenOn = (value: OpenOn): boolean => writeDevice(OPEN_ON_KEY, value)

/** Remembers the view on screen, for "Last view used". */
export function rememberView(view: View): void {
  writeDevice(LAST_VIEW_KEY, view)
}

export function startView(): View {
  const choice = readOpenOn()
  if (choice !== 'last') return choice
  const last = readDevice(LAST_VIEW_KEY)
  return isView(last) ? last : 'today'
}

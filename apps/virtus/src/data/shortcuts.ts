import { readDevice, writeDevice } from './device'

export const SHORTCUTS_KEY = 'essentia-virtus-shortcuts'

/** Single-key shortcuts are on unless they were turned off in this browser. */
export const readShortcutsOn = (): boolean => readDevice(SHORTCUTS_KEY) !== 'off'

/** Saves the choice for this browser. False when the browser would not keep it. */
export const saveShortcutsOn = (on: boolean): boolean => writeDevice(SHORTCUTS_KEY, on ? 'on' : 'off')

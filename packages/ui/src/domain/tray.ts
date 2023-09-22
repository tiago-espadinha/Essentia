import type { CSSProperties } from 'react'

/** The gap between the trigger and the tray, and the tray's margin from the window's edges. */
const GAP = 4
const EDGE = 16

export type Place = Pick<CSSProperties, 'top' | 'left' | 'minWidth' | 'maxHeight'>

/**
 * Where the tray goes: below the trigger, or above it when there is more room
 * there, kept inside the window. Fixed positioning puts it above the account
 * sheet's scrolling body instead of being clipped by it.
 */
export function placeTray(trigger: DOMRect, tray: { width: number, height: number }, view: { width: number, height: number }): Place {
  const below = view.height - trigger.bottom - GAP - EDGE
  const above = trigger.top - GAP - EDGE
  const up = tray.height > below && above > below
  const room = Math.max(0, up ? above : below)
  const height = Math.min(tray.height, room)
  const width = Math.min(Math.max(tray.width, trigger.width), view.width - 2 * EDGE)
  return {
    top: up ? trigger.top - GAP - height : trigger.bottom + GAP,
    left: Math.max(EDGE, Math.min(trigger.left, view.width - EDGE - width)),
    minWidth: Math.min(trigger.width, view.width - 2 * EDGE),
    maxHeight: room,
  }
}

import { claimTones, formatDate } from '@essentia/ui'
import { countWords, noteText, type Note } from './notes'

export type GroupKey = 'pinned' | 'today' | 'week' | 'older'

export interface NoteGroup {
  key: GroupKey
  notes: Note[]
}

const GROUPS: GroupKey[] = ['pinned', 'today', 'week', 'older']

/** Midnight at the start of the device's own day. */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/** Midnight on the Monday of the date's week. */
function startOfWeek(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7))
}

/**
 * The list's groups by when each note was last edited, empty ones left out. Notes
 * keep their given order; a pinned note is only under Pinned. A time ahead of
 * this device's clock (another device's edit) counts as today.
 */
export function groupNotes(notes: Note[], now: Date): NoteGroup[] {
  const today = startOfDay(now)
  const week = startOfWeek(now)
  const keyOf = (note: Note): GroupKey => {
    if (note.pinned) return 'pinned'
    const edited = new Date(note.updatedAt)
    return edited >= today ? 'today' : edited >= week ? 'week' : 'older'
  }
  return GROUPS.map((key) => ({ key, notes: notes.filter((note) => keyOf(note) === key) })).filter((group) => group.notes.length > 0)
}

/** A row's time for today, or its date: with the weekday inside this week, with the year outside this one. */
export function rowStamp(iso: string, now: Date): string {
  const edited = new Date(iso)
  if (edited.toDateString() === now.toDateString()) return formatDate(edited, { hour: '2-digit', minute: '2-digit' })
  const thisWeek = edited >= startOfWeek(now) && edited < startOfDay(now)
  return formatDate(edited, {
    day: 'numeric',
    month: 'short',
    ...(thisWeek && { weekday: 'short' }),
    ...(edited.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  })
}

/** The note edited last, pinned or not. */
export function lastEdited(notes: Note[]): Note | undefined {
  return notes.reduce<Note | undefined>((latest, note) => (latest && latest.updatedAt >= note.updatedAt ? latest : note), undefined)
}

/** A folder's marker tone. Hues are claimed by the oldest notes first, so editing a note moves no colour. */
export function folderTones(notes: Note[]): (folder: string) => number {
  const oldestFirst = notes.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt))
  return claimTones(oldestFirst.map((note) => note.folder).filter(Boolean))
}

// A change makes a new note object, so an unchanged note is counted once.
const wordCounts = new WeakMap<Note, number>()

export function wordCount(note: Note): number {
  let count = wordCounts.get(note)
  if (count === undefined) wordCounts.set(note, (count = countWords(noteText(note))))
  return count
}

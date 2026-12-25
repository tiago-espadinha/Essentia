import { setLocale } from '@essentia/ui'
import { afterEach, describe, expect, it } from 'vitest'
import { createNote, type Note } from '../domain/notes'
import { folderTones, groupNotes, lastEdited, rowStamp, wordCount } from '../domain/recency'

// Times are built from local parts, so the tests hold in any time zone.
const at = (year: number, month: number, day: number, hour = 12, minute = 0) => new Date(year, month - 1, day, hour, minute)
const note = (id: string, edited: Date, changes: Partial<Note> = {}): Note => ({ ...createNote(edited, id), ...changes })
const grouped = (notes: Note[], now: Date) => groupNotes(notes, now).map((group) => [group.key, group.notes.map((n) => n.id)])

describe('groupNotes', () => {
  // Thursday 10 December 2026.
  const now = at(2026, 12, 10, 15)

  it('puts every note in one group, pinned ones only under Pinned, keeping their order', () => {
    const notes = [
      note('pinned', at(2026, 12, 10), { pinned: true }),
      note('later', at(2026, 12, 10, 14)),
      note('earlier', at(2026, 12, 10, 9)),
      note('tuesday', at(2026, 12, 8)),
      note('november', at(2026, 11, 29)),
    ]
    expect(grouped(notes, now)).toEqual([
      ['pinned', ['pinned']],
      ['today', ['later', 'earlier']],
      ['week', ['tuesday']],
      ['older', ['november']],
    ])
  })

  it('leaves out empty groups', () => {
    expect(grouped([note('old', at(2026, 1, 1))], now)).toEqual([['older', ['old']]])
    expect(groupNotes([], now)).toEqual([])
  })

  it('starts today at midnight', () => {
    const notes = [note('first', at(2026, 12, 10, 0, 0)), note('last', at(2026, 12, 9, 23, 59))]
    expect(grouped(notes, now)).toEqual([['today', ['first']], ['week', ['last']]])
  })

  it('starts the week on Monday, so on a Monday the day before is before this week', () => {
    const notes = [note('monday', at(2026, 12, 7, 0, 0)), note('sunday', at(2026, 12, 6, 23, 59))]
    expect(grouped(notes, now)).toEqual([['week', ['monday']], ['older', ['sunday']]])
    expect(grouped(notes, at(2026, 12, 7, 9))).toEqual([['today', ['monday']], ['older', ['sunday']]])
    expect(grouped([notes[1]], at(2026, 12, 6, 23, 59))).toEqual([['today', ['sunday']]])
  })

  it('keeps a week that crosses into a new year together', () => {
    const notes = [note('new', at(2027, 1, 1)), note('old', at(2026, 12, 29)), note('before', at(2026, 12, 27))]
    expect(grouped(notes, at(2027, 1, 1, 13))).toEqual([['today', ['new']], ['week', ['old']], ['older', ['before']]])
  })

  it('counts a time ahead of this clock as today', () => {
    expect(grouped([note('ahead', at(2026, 12, 11))], now)).toEqual([['today', ['ahead']]])
  })
})

describe('rowStamp', () => {
  const now = at(2026, 12, 10, 15)
  const stamp = (edited: Date, from = now) => rowStamp(edited.toISOString(), from)

  afterEach(() => setLocale('en-GB'))

  it('shows the time today and the date before', () => {
    expect(stamp(at(2026, 12, 10, 0, 5))).toBe('00:05')
    expect(stamp(at(2026, 12, 8))).toMatch(/^Tue,? 8 Dec$/)
    expect(stamp(at(2026, 11, 29))).toBe('29 Nov')
  })

  it('adds the year for another year, also inside the week', () => {
    expect(stamp(at(2025, 11, 29))).toBe('29 Nov 2025')
    expect(stamp(at(2026, 12, 31), at(2027, 1, 1))).toMatch(/^Thu,? 31 Dec 2026$/)
  })

  it('follows the chosen language', () => {
    setLocale('pt-PT')
    expect(stamp(at(2026, 12, 10, 12, 40))).toBe('12:40')
    expect(stamp(at(2026, 11, 29))).toBe(new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short' }).format(at(2026, 11, 29)))
  })
})

describe('lastEdited', () => {
  it('picks the latest edit, pinned or not, and nothing from no notes', () => {
    const notes = [note('pinned', at(2026, 1, 1), { pinned: true }), note('latest', at(2026, 3, 1)), note('middle', at(2026, 2, 1))]
    expect(lastEdited(notes)?.id).toBe('latest')
    expect(lastEdited([])).toBeUndefined()
  })
})

describe('folderTones', () => {
  it('keeps each folder’s colour when a note is edited, and leaves Unfiled neutral', () => {
    const notes = ['Travel', 'Home', 'Work', ''].map((folder, i) => note(folder, at(2026, 1, i + 1), { folder }))
    const before = folderTones(notes)
    const after = folderTones([{ ...notes[2], updatedAt: at(2026, 6, 1).toISOString() }, notes[0], notes[1], notes[3]])
    for (const folder of ['Travel', 'Home', 'Work']) expect(after(folder)).toBe(before(folder))
    expect(new Set(['Travel', 'Home', 'Work'].map(before)).size).toBe(3)
    expect(before('')).toBe(0)
  })
})

describe('wordCount', () => {
  it('counts the words of the body, and again once the note changes', () => {
    const one = note('a', at(2026, 1, 1), { body: '<p>three small <strong>words</strong></p>' })
    expect(wordCount(one)).toBe(3)
    expect(wordCount({ ...one, body: '<p>now two</p>' })).toBe(2)
    expect(wordCount(note('empty', at(2026, 1, 1)))).toBe(0)
  })
})

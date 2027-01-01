import { Fragment, useState, type ReactNode } from 'react'
import { CategoryMarker, ChevronDownIcon, ChevronUpIcon, formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import type { Note } from '../../domain/notes'
import { groupNotes, rowStamp, wordCount, type GroupKey } from '../../domain/recency'
import { useToday } from '../../hooks/useToday'
import { ReadOnlyNotice } from './ReadOnlyNotice'
import { UndoNotice } from '../common/UndoNotice'

const GROUP_LABELS = { pinned: 'Pinned', today: 'Today', week: 'Earlier this week', older: 'Before that' } as const satisfies Record<GroupKey, string>

interface NoteListProps {
  /** The view's name, shown below 1024 px. */
  title: string
  /** Below 1024 px, what the list holds while no filter is on. */
  unfiltered: string
  /** In place of the list while the view holds no notes. */
  empty?: ReactNode
  /** From 1024 px, the search and filters, in place of the title. */
  head?: ReactNode
  /** Below 1024 px, the filters in use, named; empty with none. */
  filters: string[]
  /** The notes that pass the filters, pinned first. */
  notes: Note[]
  /** How many notes the view holds before the search and filters. */
  total: number
  /** A folder's marker tone. */
  toneOf: (folder: string) => number
  /** Only a folder narrows the list, so an empty list means an empty folder. */
  emptyFolder: boolean
  /** A folder or tag is on, not only the search. */
  filtered: boolean
  selectedId: string | null
  /** Below 768 px the Pinned group folds. */
  phone: boolean
  /** The latest deleted note, offered for undo. */
  deleted: Note | null
  /** The notes could not be stored here: they show with a notice and an export, and nothing adds to them. */
  readOnly: boolean
  onExport: () => void
  onSelect: (id: string) => void
  onClearFilters: () => void
  onUndo: () => void
}

export function NoteList({
  title,
  unfiltered,
  empty,
  head,
  filters,
  notes,
  total,
  toneOf,
  emptyFolder,
  filtered,
  selectedId,
  phone,
  deleted,
  readOnly,
  onExport,
  onSelect,
  onClearFilters,
  onUndo,
}: NoteListProps) {
  const today = useToday()
  const [pinnedOpen, setPinnedOpen] = useState(true)
  // The empty list then offers to clear them itself.
  const nothingMatches = total > 0 && notes.length === 0 && !emptyFolder

  return (
    <section className="pane list-pane" aria-labelledby="list-title">
      {head ? (
        <>
          <h2 id="list-title" className="visually-hidden">{t('Notes')}</h2>
          {head}
        </>
      ) : (
        <div className="list-title">
          <h2 id="list-title" className="list-title__name">{title}</h2>
          <p className="title-note" role="status">
            {filters.length > 0 ? t('Showing {filters}', { filters: filters.join(` ${t('and')} `) }) : unfiltered}
          </p>
          {filters.length > 0 && !nothingMatches && (
            <button type="button" className="button-ghost list-title__clear" onClick={onClearFilters}>{t('Clear filters')}</button>
          )}
        </div>
      )}

      {readOnly && <ReadOnlyNotice onExport={onExport} />}
      <UndoNotice deleted={deleted} onUndo={onUndo} />

      <div className="pane__body">
        {total === 0 ? empty ?? (
          <div className="empty">
            <h3 className="empty__title">{t("No notes yet.")}</h3>
            {!readOnly && <p className="empty__text">{t("Start one and it stays on this device.")}</p>}
          </div>
        ) : notes.length === 0 && emptyFolder ? (
          <div className="empty">
            <h3 className="empty__title">{t("No notes in this folder.")}</h3>
          </div>
        ) : notes.length === 0 ? (
          <div className="empty">
            <h3 className="empty__title">{t("Nothing matches.")}</h3>
            <p className="empty__text">{t(filtered ? 'No notes fit these filters.' : 'No notes fit this search.')}</p>
            <button type="button" className="button-ghost button-ghost--outlined" onClick={onClearFilters}>{t(filtered ? 'Clear filters' : 'Clear search')}</button>
          </div>
        ) : (
          groupNotes(notes, today).map((group) => {
            const folds = phone && group.key === 'pinned'
            const folded = folds && !pinnedOpen
            return (
              <Fragment key={group.key}>
                <div className="group-head">
                  {folds ? (
                    <h3 className="group-head__title group-head__title--folds">
                      <button type="button" className="group-head__fold" aria-expanded={pinnedOpen} onClick={() => setPinnedOpen(!pinnedOpen)}>
                        <span>{t(GROUP_LABELS[group.key])} · {formatNumber(group.notes.length)}</span>
                        {pinnedOpen ? <ChevronUpIcon /> : <ChevronDownIcon />}
                      </button>
                    </h3>
                  ) : (
                    <>
                      <h3 className="group-head__title">{t(GROUP_LABELS[group.key])}</h3>
                      <span className="group-head__count">{formatNumber(group.notes.length)}</span>
                    </>
                  )}
                </div>
                <ul className="notes" hidden={folded}>
                  {group.notes.map((note) => (
                    <li key={note.id}>
                      <NoteRow note={note} tone={toneOf(note.folder)} today={today} selected={note.id === selectedId} onSelect={onSelect} />
                    </li>
                  ))}
                </ul>
              </Fragment>
            )
          })
        )}
      </div>
    </section>
  )
}

function NoteRow({ note, tone, today, selected, onSelect }: {
  note: Note
  tone: number
  today: Date
  selected: boolean
  onSelect: (id: string) => void
}) {
  const words = wordCount(note)
  return (
    <button
      type="button"
      className="note-row"
      data-note-id={note.id}
      data-motion-item={note.id}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onSelect(note.id)}
    >
      <span className="note-row__title">{note.title.trim() || t('Untitled')}</span>
      <span className="note-row__meta">
        <CategoryMarker tone={tone} />
        <span className="note-row__folder">{note.folder || t('Unfiled')}</span>
        <span aria-hidden="true">·</span>
        <span className="note-row__stamp">{rowStamp(note.updatedAt, today)}</span>
      </span>
      <span className="note-row__words" aria-hidden="true">{formatNumber(words)}</span>
      <span className="visually-hidden">{t(words === 1 ? '{count} word' : '{count} words', { count: formatNumber(words) })}</span>
    </button>
  )
}

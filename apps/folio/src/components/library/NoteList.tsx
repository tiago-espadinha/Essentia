import { Fragment } from 'react'
import { CategoryMarker, formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import type { Note } from '../../domain/notes'
import { groupNotes, rowStamp, wordCount, type GroupKey } from '../../domain/recency'
import { useToday } from '../../hooks/useToday'
import { ReadOnlyNotice } from './ReadOnlyNotice'
import { UndoNotice } from '../common/UndoNotice'

const GROUP_LABELS = { pinned: 'Pinned', today: 'Today', week: 'Earlier this week', older: 'Before that' } as const satisfies Record<GroupKey, string>

interface NoteListProps {
  /** The notes that pass the filters, pinned first. */
  notes: Note[]
  /** How many notes exist at all. */
  total: number
  /** A folder's marker tone. */
  toneOf: (folder: string) => number
  /** Whether there is anything for the Filter bar to narrow by: notes, or folders kept on their own. */
  canFilter: boolean
  /** Only a folder narrows the list, so an empty list means an empty folder. */
  emptyFolder: boolean
  selectedId: string | null
  /** Whether the Filter bar (the Library, below 1024 px) is open. */
  filtersOpen: boolean
  /** Whether the folder sidebar (the Library, from 1024 px) is hidden. */
  sidebarHidden: boolean
  /** The latest deleted note, offered for undo. */
  deleted: Note | null
  /** The notes could not be stored here: they show with a notice and an export, and nothing adds to them. */
  readOnly: boolean
  onExport: () => void
  onSelect: (id: string) => void
  onToggleFilters: () => void
  onToggleSidebar: () => void
  onClearFilters: () => void
  onUndo: () => void
}

export function NoteList({
  notes,
  total,
  toneOf,
  canFilter,
  emptyFolder,
  selectedId,
  filtersOpen,
  sidebarHidden,
  deleted,
  readOnly,
  onExport,
  onSelect,
  onToggleFilters,
  onToggleSidebar,
  onClearFilters,
  onUndo,
}: NoteListProps) {
  const today = useToday()

  return (
    <section className="pane list-pane" aria-labelledby="list-title">
      <div className="pane__head">
        <h2 id="list-title" className="label">
          {t('Notes · {count}', { count: formatNumber(notes.length) })}
        </h2>
        <div className="pane__actions">
          <button
            type="button"
            className="button-ghost sidebar-toggle"
            aria-expanded={!sidebarHidden}
            aria-controls="library"
            aria-label={t('Folders')}
            title={t(sidebarHidden ? 'Show folders' : 'Hide folders')}
            onClick={onToggleSidebar}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect x="2" y="2.5" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M6 2.5v11" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
          {canFilter && (
            <button
              type="button"
              className="button-ghost filter-toggle"
              aria-expanded={filtersOpen}
              aria-controls="library"
              onClick={onToggleFilters}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2.5 4h11M4.5 8h7M6.5 12h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>{t("Filter")}</button>
          )}
        </div>
      </div>

      {readOnly && <ReadOnlyNotice onExport={onExport} />}
      <UndoNotice deleted={deleted} onUndo={onUndo} />

      <div className="pane__body">
        {total === 0 ? (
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
            <p className="empty__text">{t("No notes fit this search.")}</p>
            <button type="button" className="button-ghost button-ghost--outlined" onClick={onClearFilters}>{t("Clear search")}</button>
          </div>
        ) : (
          groupNotes(notes, today).map((group) => (
            <Fragment key={group.key}>
              <div className="group-head">
                <h3 className="group-head__title">{t(GROUP_LABELS[group.key])}</h3>
                <span className="group-head__count">{formatNumber(group.notes.length)}</span>
              </div>
              <ul className="notes">
                {group.notes.map((note) => (
                  <li key={note.id}>
                    <NoteRow note={note} tone={toneOf(note.folder)} today={today} selected={note.id === selectedId} onSelect={onSelect} />
                  </li>
                ))}
              </ul>
            </Fragment>
          ))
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

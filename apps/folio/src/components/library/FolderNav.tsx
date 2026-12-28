import { CategoryMarker, formatNumber } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { t } from '../../locale'
import { FolderForm } from './FolderForm'

export interface FolderNavProps {
  /** Every folder, sorted. */
  folders: string[]
  /** Notes per folder; '' counts the unfiled ones. */
  counts: Map<string, number>
  total: number
  /** null is every folder, '' is unfiled. */
  activeFolder: string | null
  /** Folders cannot be created, renamed or deleted. */
  readOnly: boolean
  onFolderChange: (folder: string | null) => void
  /** Creates the folder, or picks the existing one with that name; returns the folder shown. */
  onCreateFolder: (name: string) => string
  onRenameFolder: (from: string, to: string) => void
  onDeleteFolder: (folder: string) => void
}

/**
 * The folders to pick from, with their actions. With `toneOf` it is drawn for
 * the filter panel: a marker on each folder, Unfiled last, New folder as a plus.
 */
export function FolderNav({
  folders,
  counts,
  total,
  activeFolder,
  readOnly,
  toneOf,
  onFolderChange,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}: FolderNavProps & { toneOf?: (folder: string) => number }) {
  const [form, setForm] = useState<'create' | 'rename' | null>(null)
  // What takes focus once the form has closed: a control's id, or a folder's button.
  const focusNext = useRef<{ id: string } | { folder: string } | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  // A named folder, shown, can be renamed or deleted; All notes and Unfiled cannot.
  const named = activeFolder !== null && activeFolder !== '' && !readOnly ? activeFolder : null
  const renaming = form === 'rename' && named !== null
  const compact = toneOf !== undefined

  useEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    const element = 'id' in target
      ? document.getElementById(target.id)
      : [...listRef.current!.querySelectorAll<HTMLElement>('[data-folder]')].find((button) => button.dataset.folder === target.folder)
    element?.focus()
  })

  function close(next: { id: string } | { folder: string }) {
    focusNext.current = next
    setForm(null)
  }

  const unfiled = (
    <FolderItem name={t('Unfiled')} tone={toneOf?.('')} count={counts.get('') ?? 0} pressed={activeFolder === ''} onClick={() => onFolderChange('')} />
  )
  const plus = (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )

  return (
    <nav aria-labelledby="folders-title">
      <div className="library__head">
        <h2 id="folders-title" className="label">{t(compact ? 'Folder' : 'Folders')}</h2>
        {!readOnly && (
          <button
            type="button"
            id="new-folder"
            className="button-ghost library__add"
            aria-expanded={form === 'create'}
            aria-label={compact ? t('New folder') : undefined}
            title={compact ? t('New folder') : undefined}
            onClick={() => setForm(form === 'create' ? null : 'create')}
          >
            {plus}{!compact && t('New folder')}
          </button>
        )}
      </div>
      {form === 'create' && !readOnly && (
        <FolderForm
          label={t('New folder name')}
          folders={folders}
          onSubmit={(name) => close({ folder: onCreateFolder(name) })}
          onCancel={() => close({ id: 'new-folder' })}
        />
      )}
      <ul className="tag-list" ref={listRef}>
        <FolderItem id="folder-all" marked={compact} name={t('All notes')} count={total} pressed={activeFolder === null} onClick={() => onFolderChange(null)} />
        {!compact && unfiled}
        {folders.map((folder) =>
          renaming && folder === named ? (
            <li key={folder}>
              <FolderForm
                label={t('Rename “{name}”', { name: folder })}
                renaming={folder}
                folders={folders}
                onSubmit={(name) => {
                  onRenameFolder(folder, name)
                  close({ folder: name })
                }}
                onCancel={() => close({ id: 'rename-folder' })}
              />
            </li>
          ) : (
            <FolderItem
              key={folder}
              folder={folder}
              name={folder}
              tone={toneOf?.(folder)}
              count={counts.get(folder) ?? 0}
              pressed={activeFolder === folder}
              onClick={() => onFolderChange(folder)}
            />
          ),
        )}
        {compact && unfiled}
      </ul>
      {named !== null && !renaming && (
        <div className="folder-actions">
          <button type="button" id="rename-folder" className="button-ghost" onClick={() => setForm('rename')}>{t('Rename folder')}</button>
          <button type="button" id="delete-folder" className="button-ghost button-ghost--danger" onClick={() => onDeleteFolder(named)}>{t('Delete folder')}</button>
        </div>
      )}
    </nav>
  )
}

interface FolderItemProps {
  id?: string
  /** The folder's stored name, to find its button again. */
  folder?: string
  name: string
  /** Its marker's tone; without one, `marked` keeps the marker's room. */
  tone?: number
  marked?: boolean
  count: number
  pressed: boolean
  onClick: () => void
}

function FolderItem({ id, folder, name, tone, marked, count, pressed, onClick }: FolderItemProps) {
  return (
    <li>
      <button
        type="button"
        id={id}
        data-folder={folder}
        className="tag-button folder-button"
        aria-pressed={pressed}
        aria-label={t(count === 1 ? '{name}, {count} note' : '{name}, {count} notes', { name, count: formatNumber(count) })}
        title={name}
        onClick={onClick}
      >
        {tone !== undefined ? <CategoryMarker tone={tone} /> : marked && <span className="folder-button__gap" />}
        <span className="folder-button__name">{name}</span>
        <span className="folder-button__count">{formatNumber(count)}</span>
      </button>
    </li>
  )
}

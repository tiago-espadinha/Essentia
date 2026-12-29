import { CategoryMarker, formatNumber } from '@essentia/ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../../locale'
import { MoreMenu } from '../editor/MoreMenu'
import { FolderForm } from './FolderForm'
import { folderMenuId } from './folderMenuId'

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
 * The folders to pick from, each named one with its actions. With `toneOf` it is drawn for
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
  const [form, setForm] = useState<'create' | { rename: string } | null>(null)
  // What takes focus once the form has closed: a control's id, or a folder's button.
  const focusNext = useRef<{ id: string } | { folder: string } | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const renaming = form !== null && form !== 'create' && !readOnly ? form.rename : null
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
      <ul className={readOnly ? 'tag-list' : 'tag-list tag-list--menus'} ref={listRef}>
        <FolderItem id="folder-all" marked={compact} name={t('All notes')} count={total} pressed={activeFolder === null} onClick={() => onFolderChange(null)} />
        {!compact && unfiled}
        {folders.map((folder) =>
          folder === renaming ? (
            <li key={folder}>
              <FolderForm
                label={t('Rename “{name}”', { name: folder })}
                renaming={folder}
                folders={folders}
                onSubmit={(name) => {
                  onRenameFolder(folder, name)
                  close({ folder: name })
                }}
                onCancel={() => close({ id: folderMenuId(folder) })}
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
              menu={readOnly ? undefined : (
                <MoreMenu
                  id={folderMenuId(folder)}
                  label={t('{name}: rename or delete', { name: folder })}
                  title={t('Rename or delete')}
                  floating
                  items={[
                    { label: t('Rename folder'), onSelect: () => setForm({ rename: folder }) },
                    { label: t('Delete folder'), onSelect: () => onDeleteFolder(folder), danger: true },
                  ]}
                />
              )}
            />
          ),
        )}
        {compact && unfiled}
      </ul>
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
  /** The folder's actions, beside its button. */
  menu?: ReactNode
}

function FolderItem({ id, folder, name, tone, marked, count, pressed, onClick, menu }: FolderItemProps) {
  return (
    <li className="folder-row">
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
      {menu}
    </li>
  )
}

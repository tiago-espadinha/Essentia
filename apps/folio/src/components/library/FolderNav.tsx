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
 * The folders to pick from, each with its marker and each named one with its actions,
 * Unfiled last and New folder as a plus. The filter panel and the Find sheet show it.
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
  heading,
  autoFocusPressed = false,
}: FolderNavProps & {
  /** A folder's marker tone; '' is Unfiled. */
  toneOf: (folder: string) => number
  heading: string
  /** Marks the picked row as where a sheet starts. */
  autoFocusPressed?: boolean
}) {
  const [form, setForm] = useState<'create' | { rename: string } | null>(null)
  // What takes focus once the form has closed: a control's id, or a folder's button.
  const focusNext = useRef<{ id: string } | { folder: string } | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const renaming = form !== null && form !== 'create' && !readOnly ? form.rename : null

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

  return (
    <nav aria-labelledby="folders-title">
      <div className="library__head">
        <h2 id="folders-title" className="label">{heading}</h2>
        {!readOnly && (
          <button
            type="button"
            id="new-folder"
            className="button-ghost library__add"
            aria-expanded={form === 'create'}
            aria-label={t('New folder')}
            title={t('New folder')}
            onClick={() => setForm(form === 'create' ? null : 'create')}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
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
        <FolderItem id="folder-all" name={t('All notes')} count={total} pressed={activeFolder === null} autoFocus={autoFocusPressed} onClick={() => onFolderChange(null)} />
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
              tone={toneOf(folder)}
              count={counts.get(folder) ?? 0}
              pressed={activeFolder === folder}
              autoFocus={autoFocusPressed}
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
        <FolderItem name={t('Unfiled')} tone={toneOf('')} count={counts.get('') ?? 0} pressed={activeFolder === ''} autoFocus={autoFocusPressed} onClick={() => onFolderChange('')} />
      </ul>
    </nav>
  )
}

interface FolderItemProps {
  id?: string
  /** The folder's stored name, to find its button again. */
  folder?: string
  name: string
  /** Its marker's tone; All notes has none and keeps the marker's room. */
  tone?: number
  count: number
  pressed: boolean
  autoFocus?: boolean
  onClick: () => void
  /** The folder's actions, beside its button. */
  menu?: ReactNode
}

function FolderItem({ id, folder, name, tone, count, pressed, autoFocus, onClick, menu }: FolderItemProps) {
  return (
    <li className="folder-row">
      <button
        type="button"
        id={id}
        data-folder={folder}
        className="tag-button folder-button"
        aria-pressed={pressed}
        data-autofocus={autoFocus && pressed ? '' : undefined}
        aria-label={t(count === 1 ? '{name}, {count} note' : '{name}, {count} notes', { name, count: formatNumber(count) })}
        title={name}
        onClick={onClick}
      >
        {tone !== undefined ? <CategoryMarker tone={tone} /> : <span className="folder-button__gap" />}
        <span className="folder-button__name">{name}</span>
        <span className="folder-button__count">{formatNumber(count)}</span>
      </button>
      {menu}
    </li>
  )
}

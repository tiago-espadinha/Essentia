import { t } from './locale'
import { ClaimDialog, getSupabase, useAuth } from '@essentia/supabase'
import { AppHeader, Button, CreatePill, FindButton, PlusIcon, Search, useLocale, useRecordMotion } from '@essentia/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Account } from './components/common/Account'
import { Editor } from './components/editor/Editor'
import { ListFilters } from './components/library/ListFilters'
import { FIND_BUTTON_ID, NoteFindSheet } from './components/library/NoteFindSheet'
import { NoteList } from './components/library/NoteList'
import { countByFolder, countByTag, existingFolder, filterNotes, noteText, tagsOf, type Note } from './domain/notes'
import { DeleteAnnouncer } from './components/common/UndoNotice'
import { ConvertDialog } from './components/editor/ConvertDialog'
import { DeleteFolderDialog } from './components/library/DeleteFolderDialog'
import { VersionsDialog } from './components/editor/VersionsDialog'
import { ShareDialog } from './components/sharing/ShareDialog'
import { DeleteSharedDialog } from './components/sharing/DeleteSharedDialog'
import { LinkBackNotice } from './components/sharing/LinkBackNotice'
import { unshareNote } from './data/remote'
import { folderTones, lastEdited } from './domain/recency'
import { versionsOf } from './domain/versions'
import { useAutoVersion } from './hooks/useAutoVersion'
import { exportAll } from './data/export'
import { SYNC_FAILED, useNotes } from './hooks/useNotes'
import { useMedia } from './hooks/useMedia'

/** Matches folio.css: one pane at a time below 768 px. */
const PHONE = '(width < 768px)'

/** From 1024 px the filters sit at the head of the list; below, in the Find sheet. */
const WIDE = '(width >= 1024px)'

/** The header's create button; below 768 px the create pill stands in for it. */
const NEW_NOTE_ID = 'new-note'

// Null without the suite's account settings: Folio then stays on this device.
const client = getSupabase()

export default function App() {
  const locale = useLocale()
  useEffect(() => { document.title = `Folio · ${t('Your Notes')} · Essentia` }, [locale])
  const {
    notes, versions, folders, readOnly, saveFailed, syncState, sync, shared, markShared, unclaimed, answer, add, update, saveVersion,
    restoreVersion, convert, remove, restore, createFolder, renameFolder, deleteFolder, moveNote,
  } = useNotes(client)
  const auth = useAuth(client)
  const autoVersion = useAutoVersion(saveVersion)
  const phone = useMedia(PHONE)
  const wide = useMedia(WIDE)
  // The open dialog, the note it is for and the control that opened it; it closes if the note goes.
  const [dialog, setDialog] = useState<{ kind: 'versions' | 'convert' | 'share' | 'delete'; noteId: string; returnFocusId: string } | null>(null)
  // Bumped when a restore or conversion replaces the open note's body, which the editor writes into the DOM only on mount.
  // The editor's key also holds the note's format, so a conversion made in another tab remounts it too.
  const [revision, setRevision] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // The latest deleted note, until it is restored or another one is deleted.
  const [deleted, setDeleted] = useState<Note | null>(null)
  // A shared note put back by an undo, whose link works again, until sharing stops or another note opens.
  const [linkBack, setLinkBack] = useState<{ id: string; stopped: boolean } | null>(null)
  // The note whose title takes focus when its editor mounts or shows.
  const [titleFocusId, setTitleFocusId] = useState<string | null>(null)
  // Below 768 px one pane shows at a time: the list, or the open note's editor.
  const [view, setView] = useState<'list' | 'editor'>('list')
  const [query, setQuery] = useState('')
  // A note shows only if it carries all of these.
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  // null is every folder, '' the unfiled notes.
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null)
  // The folder whose deletion is being confirmed.
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null)
  // The latest folder change, announced to screen readers.
  const [folderNotice, setFolderNotice] = useState('')
  // The Find sheet, below 1024 px.
  const [finding, setFinding] = useState(false)
  if (finding && wide) setFinding(false)
  const clearTitleFocus = useCallback(() => setTitleFocusId(null), [])
  // A row to focus once the list has rendered; `id: null` means New note.
  const rowToFocus = useRef<{ id: string | null } | null>(null)
  // All notes takes focus once a deleted folder's dialog has closed.
  const allNotesToFocus = useRef(false)
  const mainRef = useRef<HTMLElement>(null)
  const motion = useRecordMotion(mainRef)

  useEffect(() => {
    const target = rowToFocus.current
    if (!target) return
    rowToFocus.current = null
    const main = mainRef.current!
    const row = [...main.querySelectorAll<HTMLElement>('.note-row')].find((r) => r.dataset.noteId === target.id)
    // A row folded away with the other pinned notes leaves focus on their heading.
    const hidden = row?.closest('[hidden]') && main.querySelector<HTMLElement>('.group-head__fold')
    ;(hidden || row || document.querySelector<HTMLElement>(phone ? '.ui-create-pill' : `#${NEW_NOTE_ID}`))?.focus()
  })

  useEffect(() => {
    if (!allNotesToFocus.current) return
    allNotesToFocus.current = false
    document.getElementById('folder-all')?.focus()
  })

  const counts = countByFolder(notes)
  const tags = tagsOf(notes)
  // A tag filter lapses once no note carries the tag any more.
  const activeTags = selectedTags.filter((tag) => tags.includes(tag))
  if (activeTags.length < selectedTags.length) setSelectedTags(activeTags)
  // So does a folder filter once the folder is gone.
  const activeFolder = selectedFolder === '' || (selectedFolder !== null && folders.includes(selectedFolder)) ? selectedFolder : null
  if (activeFolder === null && selectedFolder !== null) setSelectedFolder(null)
  const visible = filterNotes(notes, query, activeTags, activeFolder)
  // With nothing chosen yet, or the chosen note gone, the note edited last is open, pinned or not.
  const selected = notes.find((note) => note.id === selectedId) ?? lastEdited(visible) ?? null
  const dialogNote = dialog && notes.find((note) => note.id === dialog.noteId)
  if (dialog && !dialogNote) setDialog(null)
  // The link notice is for the note put back; it goes once another note is open.
  if (linkBack && selected?.id !== linkBack.id) setLinkBack(null)

  // A restore or conversion saves the note first, so an autosave pending for it would only repeat that.
  function replaceBody(id: string, change: () => void) {
    autoVersion.cancel(id)
    change()
    setRevision(revision + 1)
    setDialog(null)
  }

  // The open note is held before the list is narrowed, so a filter never swaps it for another.
  function holdOpenNote() {
    if (selected) setSelectedId(selected.id)
  }

  function search(next: string) {
    holdOpenNote()
    setQuery(next)
  }

  function pickFolder(folder: string | null) {
    holdOpenNote()
    setSelectedFolder(folder)
  }

  function toggleTag(tag: string) {
    holdOpenNote()
    setSelectedTags(activeTags.includes(tag) ? activeTags.filter((other) => other !== tag) : [...activeTags, tag])
  }

  function clearTags() {
    holdOpenNote()
    setSelectedTags([])
  }

  function clearFilters() {
    setQuery('')
    setSelectedTags([])
    setSelectedFolder(null)
  }

  // A name already in use, in any case, picks that folder instead of making another.
  function addFolder(name: string): string {
    const existing = existingFolder(folders, name)
    if (!existing) {
      createFolder(name)
      setFolderNotice(t('Added the folder “{name}”.', { name }))
    }
    pickFolder(existing ?? name)
    return existing ?? name
  }

  // Submitting the name unchanged leaves the folder and its notes' dates alone.
  // Renaming or deleting redates the folder's notes, so the open note is held.
  function renameAnyFolder(from: string, to: string) {
    if (to === from) return
    holdOpenNote()
    renameFolder(from, to)
    if (activeFolder === from) setSelectedFolder(to)
    setFolderNotice(t('Renamed the folder to “{name}”.', { name: to }))
  }

  function confirmDeleteFolder(folder: string) {
    holdOpenNote()
    deleteFolder(folder)
    if (activeFolder === folder) setSelectedFolder(null)
    setFolderToDelete(null)
    allNotesToFocus.current = true
    setFolderNotice(t('Deleted the folder “{name}”.', { name: folder }))
  }

  // The note stays open even when it leaves the folder shown, as it does while edited.
  function moveOpenNote(note: Note, name: string) {
    const folder = name && (existingFolder(folders, name) ?? name)
    if (folder === note.folder) return
    const id = note.id
    setSelectedId(id)
    moveNote(id, folder)
    setFolderNotice(folder ? t('Moved to “{name}”.', { name: folder }) : t('Moved to Unfiled.'))
  }

  // A new note is blank, so the search and tag are cleared to show it; it goes
  // into the folder being shown.
  function newNote() {
    if (readOnly) return
    setQuery('')
    setSelectedTags([])
    const note = motion(() => add(activeFolder ?? ''))
    setSelectedId(note.id)
    setTitleFocusId(note.id)
    setView('editor')
  }

  // On a phone the list gives way to the editor, so focus follows into it.
  function openNote(id: string) {
    setSelectedId(id)
    setView('editor')
    if (phone) setTitleFocusId(id)
  }

  function backToList(id: string) {
    setView('list')
    rowToFocus.current = { id }
  }

  // The next note in the list opens (or the previous one at the end), and focus goes to its row.
  function deleteNote(id: string) {
    const position = visible.findIndex((note) => note.id === id)
    const next = (visible[position + 1] ?? visible[position - 1])?.id ?? null
    autoVersion.cancel(id)
    setLinkBack(null)
    setDeleted(notes.find((note) => note.id === id)!)
    motion(() => remove(id))
    setSelectedId(next)
    setView('list')
    rowToFocus.current = { id: next }
  }

  // The note comes back as it was and reopens, with focus on its title. As for
  // a new note, filters that would hide it are cleared.
  function undoDelete() {
    if (!deleted) return
    if (filterNotes([deleted], query, activeTags, activeFolder).length === 0) clearFilters()
    motion(() => restore(deleted))
    if (shared.includes(deleted.id)) setLinkBack({ id: deleted.id, stopped: false })
    setDeleted(null)
    setSelectedId(deleted.id)
    setTitleFocusId(deleted.id)
    setView('editor')
  }

  const toneOf = folderTones(notes)
  const searched = query.trim()
  const filtersInUse = [
    ...(activeFolder === null ? [] : [activeFolder || t('Unfiled')]),
    ...activeTags.map((tag) => `#${tag}`),
    ...(searched ? [t('“{search}”', { search: searched })] : []),
  ]
  const folderNav = {
    folders,
    counts,
    total: notes.length,
    activeFolder,
    readOnly,
    onFolderChange: pickFolder,
    onCreateFolder: addFolder,
    onRenameFolder: renameAnyFolder,
    onDeleteFolder: setFolderToDelete,
  }

  return (
    <>
      <AppHeader
        name="Folio"
        icon="folio"
        create={!readOnly && <Button id={NEW_NOTE_ID} variant="primary" icon={<PlusIcon />} onClick={newNote}>{t('New note')}</Button>}
        actions={<>
          {!wide && <FindButton id={FIND_BUTTON_ID} count={filtersInUse.length} onClick={() => {
            // A phone shows one pane: the list, which the sheet narrows.
            holdOpenNote()
            setView('list')
            setFinding(true)
          }} />}
          <Search sourceLabel={t('Your Notes')}
            records={notes.map((note) => ({ id: note.id, title: note.title || t('Untitled'), text: `${noteText(note)} ${note.tags.join(' ')}` }))}
            onSelect={(id) => {
              clearFilters()
              openNote(id)
              setTitleFocusId(id)
            }} />
        </>}
        account={<Account auth={auth} client={client} syncState={syncState} onSync={sync} />}
      />
      <main
        className="folio"
        ref={mainRef}
        data-view={selected && view === 'editor' ? 'editor' : 'list'}
      >
        <h1 className="visually-hidden">{t("Folio notes")}</h1>
        <DeleteAnnouncer deleted={deleted} />
        <p className="visually-hidden" role="status">{folderNotice}</p>
        <NoteList
          head={wide && (
            <ListFilters
              {...folderNav}
              query={query}
              tags={tags}
              tagCounts={countByTag(notes)}
              activeTags={activeTags}
              shown={visible.length}
              toneOf={toneOf}
              onQueryChange={search}
              onToggleTag={toggleTag}
              onClearAll={() => {
                clearTags()
                setSelectedFolder(null)
              }}
            />
          )}
          filters={filtersInUse}
          notes={visible}
          total={notes.length}
          toneOf={toneOf}
          emptyFolder={activeFolder !== null && query === '' && activeTags.length === 0}
          filtered={activeFolder !== null || activeTags.length > 0}
          selectedId={selected?.id ?? null}
          phone={phone}
          deleted={deleted}
          readOnly={readOnly}
          onExport={() => exportAll(notes, versions)}
          onSelect={openNote}
          onClearFilters={() => {
            holdOpenNote()
            clearFilters()
            // Its button goes with the filters.
            document.getElementById(FIND_BUTTON_ID)?.focus()
          }}
          onUndo={undoDelete}
        />
        {/* Entering the editor holds its note, so a newer one arriving from another tab or device does not replace it. */}
        <section
          data-motion-detail
          className="pane editor-pane"
          aria-label={t("Editor")}
          onFocus={() => selected && setSelectedId(selected.id)}
        >
          {syncState === 'failed' && (
            <p className="notice" role="status">
              {t(SYNC_FAILED)}{' '}
              <button type="button" className="undo__button" onClick={() => void sync()}>{t("Try again")}</button>
            </p>
          )}
          {saveFailed && (
            <p className="notice" role="alert">{t("Couldn’t save on this device. Your changes last until you close the page.")}</p>
          )}
          {client && selected && linkBack?.id === selected.id && (linkBack.stopped || shared.includes(selected.id)) && (
            <LinkBackNotice
              title={selected.title}
              stopped={linkBack.stopped}
              onStop={async () => {
                await unshareNote(client, selected.id)
                setLinkBack({ id: selected.id, stopped: true })
                markShared(selected.id, false)
              }}
            />
          )}
          {selected ? (
            <Editor
              key={`${selected.id}:${selected.format}:${revision}`}
              note={selected}
              folders={folders}
              readOnly={readOnly}
              autoFocus={selected.id === titleFocusId}
              onFocused={clearTitleFocus}
              onChange={(changes) => {
                // Editing holds the note open, even if it moves in the list or drops out of it.
                setSelectedId(selected.id)
                update(selected.id, changes)
                if ('title' in changes || 'body' in changes) autoVersion.schedule(selected.id)
              }}
              onMove={(folder) => moveOpenNote(selected, folder)}
              onBack={() => backToList(selected.id)}
              onVersions={(returnFocusId) => setDialog({ kind: 'versions', noteId: selected.id, returnFocusId })}
              onConvert={(returnFocusId) => setDialog({ kind: 'convert', noteId: selected.id, returnFocusId })}
              onShare={client ? (returnFocusId) => setDialog({ kind: 'share', noteId: selected.id, returnFocusId }) : undefined}
              // A shared note's link stops working while it is deleted, so that is asked first.
              onDelete={(returnFocusId) =>
                shared.includes(selected.id) ? setDialog({ kind: 'delete', noteId: selected.id, returnFocusId }) : deleteNote(selected.id)
              }
            />
          ) : (
            <p className="editor-pane__idle">{t("Your note opens here.")}</p>
          )}
        </section>
      </main>
      {phone && !(selected && view === 'editor') && !readOnly && <CreatePill label={t('New note')} onClick={newNote} />}
      {unclaimed > 0 && auth.status === 'signed-in' && (
        <ClaimDialog
          count={unclaimed}
          noun={[t('note'), t('notes')]}
          email={auth.email}
          decline="keep"
          note={t('Notes added to your account leave this device when you sign out.')}
          onAnswer={answer}
        />
      )}
      {dialog?.kind === 'versions' && dialogNote && (
        <VersionsDialog
          note={dialogNote}
          versions={versionsOf(versions, dialogNote.id)}
          returnFocusId={dialog.returnFocusId}
          onSave={() => saveVersion(dialogNote.id)}
          onRestore={(version) => replaceBody(dialogNote.id, () => restoreVersion(dialogNote.id, version))}
          onClose={() => setDialog(null)}
        />
      )}
      {finding && !wide && (
        <NoteFindSheet
          {...folderNav}
          query={query}
          tags={tags}
          tagCounts={countByTag(notes)}
          activeTags={activeTags}
          toneOf={toneOf}
          notice={folderNotice}
          onQueryChange={search}
          onToggleTag={toggleTag}
          onClearAll={() => {
            holdOpenNote()
            clearFilters()
          }}
          onClose={() => setFinding(false)}
        />
      )}
      {folderToDelete !== null && (
        <DeleteFolderDialog
          folder={folderToDelete}
          count={counts.get(folderToDelete) ?? 0}
          onDelete={() => confirmDeleteFolder(folderToDelete)}
          onClose={() => setFolderToDelete(null)}
        />
      )}
      {dialog?.kind === 'share' && dialogNote && client && (
        <ShareDialog
          note={dialogNote}
          auth={auth}
          client={client}
          returnFocusId={dialog.returnFocusId}
          onSync={sync}
          onShared={(on) => markShared(dialogNote.id, on)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'delete' && dialogNote && (
        <DeleteSharedDialog
          note={dialogNote}
          returnFocusId={dialog.returnFocusId}
          onDelete={() => {
            setDialog(null)
            deleteNote(dialogNote.id)
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'convert' && dialogNote && (
        <ConvertDialog
          note={dialogNote}
          returnFocusId={dialog.returnFocusId}
          onConvert={() => replaceBody(dialogNote.id, () => convert(dialogNote.id))}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  )
}

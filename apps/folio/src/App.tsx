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
import { SharedBanner } from './components/sharing/SharedBanner'
import { SharedEmpty, type SharedState } from './components/sharing/SharedEmpty'
import { shareUrl } from './domain/share'
import { unshareNote } from './data/remote'
import { folderTones, lastEdited } from './domain/recency'
import { versionsOf } from './domain/versions'
import { useAutoVersion } from './hooks/useAutoVersion'
import { exportAll } from './data/export'
import { SYNC_FAILED, useNotes } from './hooks/useNotes'
import { PHONE, useMedia } from './hooks/useMedia'
import { useBackEntry } from './hooks/useBackEntry'
import { useKeyboardViewport } from './hooks/useKeyboardViewport'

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
    notes, versions, folders, readOnly, saveFailed, syncState, sync, links, markShared, unclaimed, answer, add, update, saveVersion,
    restoreVersion, convert, remove, restore, createFolder, renameFolder, deleteFolder, moveNote,
  } = useNotes(client)
  const auth = useAuth(client)
  const autoVersion = useAutoVersion(saveVersion)
  const phone = useMedia(PHONE)
  const wide = useMedia(WIDE)
  // The open dialog, the note it is for and the control that opened it; it closes if the note goes.
  const [dialog, setDialog] = useState<{ kind: 'versions' | 'convert' | 'share' | 'delete'; noteId: string; returnFocusId: string; nextId?: string | null } | null>(null)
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
  // The header view: every note, newest first, or only the ones with a link.
  const [list, setList] = useState<'recent' | 'shared'>('recent')
  const [query, setQuery] = useState('')
  // A note shows only if it carries all of these.
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  // null is every folder, '' the unfiled notes.
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null)
  // The folder whose deletion is being confirmed.
  const [folderToDelete, setFolderToDelete] = useState<string | null>(null)
  // The latest folder or sharing change, announced to screen readers.
  const [notice, setNotice] = useState('')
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
    const foldButton = row?.closest('[hidden]') && main.querySelector<HTMLElement>('.group-head__fold')
    // A row that has gone since it was chosen leaves focus on the open note's.
    ;(foldButton || row || main.querySelector<HTMLElement>('.note-row[aria-current]') || document.querySelector<HTMLElement>(phone ? '.ui-create-pill' : `#${NEW_NOTE_ID}`))?.focus()
  })

  useEffect(() => {
    if (!allNotesToFocus.current) return
    allNotesToFocus.current = false
    document.getElementById('folder-all')?.focus()
  })

  const isShared = (id: string) => links?.has(id) ?? false
  const inShared = list === 'shared'
  // What the view holds, before the search and filters.
  const listed = inShared ? notes.filter((note) => isShared(note.id)) : notes
  const counts = countByFolder(notes)
  const tags = tagsOf(notes)
  // A tag filter lapses once no note carries the tag any more.
  const activeTags = selectedTags.filter((tag) => tags.includes(tag))
  if (activeTags.length < selectedTags.length) setSelectedTags(activeTags)
  // So does a folder filter once the folder is gone.
  const activeFolder = selectedFolder === '' || (selectedFolder !== null && folders.includes(selectedFolder)) ? selectedFolder : null
  if (activeFolder === null && selectedFolder !== null) setSelectedFolder(null)
  const visible = filterNotes(listed, query, activeTags, activeFolder)
  // With nothing chosen yet, or the chosen note gone, the note edited last is open, pinned or not.
  // An open note stays open if its link ends elsewhere, so typing is never cut off.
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

  function clearFilters() {
    holdOpenNote()
    setQuery('')
    setSelectedTags([])
    setSelectedFolder(null)
  }

  // A name already in use, in any case, picks that folder instead of making another.
  function addFolder(name: string): string {
    const existing = existingFolder(folders, name)
    if (!existing) {
      createFolder(name)
      setNotice(t('Added the folder “{name}”.', { name }))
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
    setNotice(t('Renamed the folder to “{name}”.', { name: to }))
  }

  function confirmDeleteFolder(folder: string) {
    holdOpenNote()
    deleteFolder(folder)
    if (activeFolder === folder) setSelectedFolder(null)
    setFolderToDelete(null)
    allNotesToFocus.current = true
    setNotice(t('Deleted the folder “{name}”.', { name: folder }))
  }

  // The note stays open even when it leaves the folder shown, as it does while edited.
  function moveOpenNote(note: Note, name: string) {
    const folder = name && (existingFolder(folders, name) ?? name)
    if (folder === note.folder) return
    const id = note.id
    setSelectedId(id)
    moveNote(id, folder)
    setNotice(folder ? t('Moved to “{name}”.', { name: folder }) : t('Moved to Unfiled.'))
  }

  // Shared asks the account again, as a link may have changed on another device.
  function chooseList(next: 'recent' | 'shared') {
    setView('list')
    if (next === list) return
    setList(next)
    if (next !== 'shared') return
    // A note without a link is not carried over.
    if (selectedId !== null && !isShared(selectedId)) setSelectedId(null)
    void sync()
  }

  /** The note that takes this one's place in the list. */
  function neighbourOf(id: string): string | null {
    const position = visible.findIndex((note) => note.id === id)
    return (visible[position + 1] ?? visible[position - 1])?.id ?? null
  }

  // A new note is blank, so the search and tag are cleared to show it; it goes
  // into the folder being shown.
  function newNote() {
    if (readOnly) return
    setQuery('')
    setSelectedTags([])
    // It has no link yet, so it opens among all the notes.
    setList('recent')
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
    const next = neighbourOf(id)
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
    if (isShared(deleted.id)) setLinkBack({ id: deleted.id, stopped: false })
    else setList('recent')
    setDeleted(null)
    setSelectedId(deleted.id)
    setTitleFocusId(deleted.id)
    setView('editor')
  }

  // The note has left Shared: the next one opens, and a phone returns to the list.
  function leaveShared(next: string | null, moveFocus: boolean) {
    setSelectedId(next)
    setView('list')
    if (moveFocus) rowToFocus.current = { id: next }
  }

  function sharedState(): SharedState {
    if (!client) return 'unavailable'
    if (auth.status === 'signed-out') return 'signed-out'
    const unreachable = syncState === 'failed' || readOnly
    if (links === null) return unreachable ? 'unchecked' : 'checking'
    return unreachable ? 'none-last-time' : 'none'
  }

  // A phone showing a note: the header's arrow and the browser's Back both lead to the list.
  const noteShown = phone && view === 'editor' && !!selected
  useBackEntry(noteShown, (open) => {
    if (!phone || !selected) return
    if (open) return openNote(selected.id)
    if (view !== 'editor') return
    setDialog(null)
    backToList(selected.id)
  })
  useKeyboardViewport(noteShown)

  const link = selected && links?.get(selected.id)
  const toneOf = folderTones(notes)
  const searched = query.trim()
  const filtersInUse = [
    ...(activeFolder === null ? [] : [activeFolder || t('Unfiled')]),
    ...activeTags.map((tag) => `#${tag}`),
    ...(searched ? [t('“{search}”', { search: searched })] : []),
  ]
  const folderNav = {
    folders,
    counts: countByFolder(listed),
    total: listed.length,
    activeFolder,
    readOnly,
    onFolderChange: pickFolder,
    onCreateFolder: addFolder,
    onRenameFolder: renameAnyFolder,
    onDeleteFolder: setFolderToDelete,
  }

  // Above the note's page. On a phone they scroll with it, so the keyboard's
  // smaller screen still has room for the text.
  const notices = (
    <>
      {syncState === 'failed' && (
        <p className="notice" role="status">
          {t(SYNC_FAILED)}{' '}
          <button type="button" className="undo__button" onClick={() => void sync()}>{t("Try again")}</button>
        </p>
      )}
      {saveFailed && (
        <p className="notice" role="alert">{t("Couldn’t save on this device. Your changes last until you close the page.")}</p>
      )}
      {/* In Shared, the banner already says the link works. */}
      {client && !inShared && selected && linkBack?.id === selected.id && (linkBack.stopped || isShared(selected.id)) && (
        <LinkBackNotice
          title={selected.title}
          stopped={linkBack.stopped}
          onStop={async () => {
            await unshareNote(client, selected.id)
            setLinkBack({ id: selected.id, stopped: true })
            markShared(selected.id, null)
          }}
        />
      )}
    </>
  )

  return (
    <>
      <AppHeader
        name="Folio"
        icon="folio"
        tagline={t('Your notes')}
        viewMenu
        back={noteShown ? { label: t(inShared ? 'Back to Shared' : 'Back to Recent'), onClick: () => backToList(selected.id) } : undefined}
        views={{
          label: t('Views'),
          items: [
            { id: 'recent', label: t('Recent'), hint: t('Newest first') },
            { id: 'shared', label: t('Shared'), hint: t('Notes with a link') },
          ],
          current: list,
          onSelect: (id) => chooseList(id as 'recent' | 'shared'),
          action: readOnly ? undefined : { label: t('New note'), onSelect: newNote },
        }}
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
              if (!isShared(id)) setList('recent')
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
        <p className="visually-hidden" role="status">{notice}</p>
        <NoteList
          title={t(inShared ? 'Shared' : 'Recent')}
          unfiltered={t(inShared ? 'Notes with a link' : 'All notes')}
          empty={inShared ? <SharedEmpty state={sharedState()} onRetry={syncState === 'failed' ? () => void sync() : undefined} /> : undefined}
          head={wide && (
            <ListFilters
              {...folderNav}
              query={query}
              tags={tags}
              tagCounts={countByTag(listed)}
              activeTags={activeTags}
              shown={visible.length}
              linked={inShared}
              toneOf={toneOf}
              onQueryChange={search}
              onToggleTag={toggleTag}
              onClearAll={() => {
                pickFolder(null)
                setSelectedTags([])
              }}
            />
          )}
          filters={filtersInUse}
          notes={visible}
          total={listed.length}
          toneOf={toneOf}
          emptyFolder={!inShared && activeFolder !== null && query === '' && activeTags.length === 0}
          filtered={activeFolder !== null || activeTags.length > 0}
          selectedId={selected?.id ?? null}
          phone={phone}
          deleted={deleted}
          readOnly={readOnly}
          onExport={() => exportAll(notes, versions)}
          onSelect={openNote}
          onClearFilters={() => {
            clearFilters()
            // Its button goes with the filters.
            document.getElementById(wide ? 'search' : FIND_BUTTON_ID)?.focus()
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
          {!phone && notices}
          {selected ? (
            <Editor
              key={`${selected.id}:${selected.format}:${revision}`}
              note={selected}
              folders={folders}
              tone={toneOf(selected.folder)}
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
              onLeaveTags={(tags) => update(selected.id, { tags })}
              onVersions={(returnFocusId) => setDialog({ kind: 'versions', noteId: selected.id, returnFocusId })}
              onConvert={(returnFocusId) => setDialog({ kind: 'convert', noteId: selected.id, returnFocusId })}
              onShare={client ? (returnFocusId) => {
                setSelectedId(selected.id)
                setDialog({ kind: 'share', noteId: selected.id, returnFocusId, nextId: neighbourOf(selected.id) })
              } : undefined}
              notices={phone && notices}
              banner={client && inShared && link && (
                <SharedBanner
                  key={selected.id}
                  url={shareUrl(link)}
                  onStop={() => unshareNote(client, selected.id)}
                  onStopped={(showing) => {
                    const { activeElement } = document
                    const next = neighbourOf(selected.id)
                    markShared(selected.id, null)
                    // Named, so a second stop in a row is announced too.
                    setNotice(t('Stopped sharing “{title}”. The old link no longer works.', { title: selected.title.trim() || t('Untitled') }))
                    // Focus moves unless the person has gone elsewhere since. A row can still hold it,
                    // as a clicked button does not take focus in every browser.
                    if (showing) leaveShared(next, activeElement === document.body || !!activeElement?.closest('.editor-pane, .note-row'))
                  }}
                />
              )}
              // A shared note's link stops working while it is deleted, so that is asked first.
              onDelete={(returnFocusId) =>
                isShared(selected.id) ? setDialog({ kind: 'delete', noteId: selected.id, returnFocusId }) : deleteNote(selected.id)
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
      {finding && (
        <NoteFindSheet
          {...folderNav}
          query={query}
          tags={tags}
          tagCounts={countByTag(listed)}
          activeTags={activeTags}
          toneOf={toneOf}
          notice={notice}
          onQueryChange={search}
          onToggleTag={toggleTag}
          onClearAll={clearFilters}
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
          onShared={(linkId) => markShared(dialogNote.id, linkId)}
          onClose={() => {
            // Stopped from Shared: the note has left the list, so its row cannot take focus back.
            if (inShared && !isShared(dialogNote.id)) leaveShared(dialog.nextId ?? null, true)
            setDialog(null)
          }}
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

import { CategoryMarker, formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { insertTransfer, placeCaretAt } from '../../domain/editing'
import { countWords, formatDate, formatPageDate, noteText, type Note, type NoteChanges } from '../../domain/notes'
import { sanitizeHtml } from '../../domain/sanitize'
import { useMarkdownFormat } from '../../hooks/useMarkdownFormat'
import { PHONE, useMedia } from '../../hooks/useMedia'
import { MarkdownBody, ModeSwitch, type Mode } from './MarkdownBody'
import { MarkdownToolbar } from './MarkdownToolbar'
import { FolderField } from './FolderField'
import { MORE_BUTTON_ID, MoreMenu } from './MoreMenu'
import { TagsField } from './TagsField'
import { Toolbar } from './Toolbar'

interface EditorProps {
  note: Note
  /** Every folder, for the folder picker. */
  folders: string[]
  /** The colour of the note's folder, as in the list. */
  tone: number
  /** Shown for reading only: no formatting, pinning or deleting, and every field is read-only. */
  readOnly: boolean
  /** Focus the title (a note just created, or opened on a phone). */
  autoFocus: boolean
  onFocused: () => void
  onChange: (changes: NoteChanges) => void
  onMove: (folder: string) => void
  /** Saves a tag still being typed as the page goes, without reopening the note. */
  onLeaveTags: (tags: string[]) => void
  /** Opens Versions; its dialog returns focus to the control with this id. */
  onVersions: (returnFocusId: string) => void
  /** Opens Convert; its dialog returns focus to the control with this id. */
  onConvert: (returnFocusId: string) => void
  /** Opens Share; left out when the suite has no account service. */
  onShare?: (returnFocusId: string) => void
  /** Deletes, or asks first; a dialog returns focus to the control with this id. */
  onDelete: (returnFocusId: string) => void
  /** Shown above the page, under the bar from 768 px. */
  banner?: ReactNode
  /** On phones, the app's notices, shown with the banner at the top of the page. */
  notices?: ReactNode
}

const SHARE_BUTTON_ID = 'share-button'

/**
 * One note. Remounted per note (keyed by id), so the body is written into the DOM once.
 * A markdown note is edited as its source text, with a preview beside it: the
 * rich editor would turn it into HTML. Below 768 px the bar goes: its actions
 * move to a "⋯" beside the title and formatting to the bottom edge. The body
 * keeps its place in the tree across that, as its text is written only on mount.
 */
export function Editor({ note, folders, tone, readOnly, autoFocus, onFocused, onChange, onMove, onLeaveTags, onVersions, onConvert, onShare, onDelete, banner, notices }: EditorProps) {
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const sourceRef = useRef<HTMLTextAreaElement>(null)
  const markdown = note.format === 'markdown'
  // Text dragged within the body moves natively; anything from outside is cleaned first.
  const draggingInside = useRef(false)
  const [mode, setMode] = useState<Mode>('write')
  const phone = useMedia(PHONE)
  const markdownFormat = useMarkdownFormat(sourceRef, (body) => onChange({ body }))

  // Before paint, so switching notes never shows an empty body.
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.innerHTML = note.body
    // Only on mount: afterwards the DOM is the source and the note follows it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!autoFocus) return
    titleRef.current?.focus()
    onFocused()
  }, [autoFocus, onFocused])

  function saveBody() {
    onChange({ body: sanitizeHtml(bodyRef.current!.innerHTML) })
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    if (draggingInside.current) return
    event.preventDefault()
    placeCaretAt(event.clientX, event.clientY)
    insertTransfer(event.dataTransfer)
    saveBody()
  }

  // Enter in the title moves on to the body instead of breaking the title.
  function titleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    ;(bodyRef.current ?? sourceRef.current)?.focus()
  }

  const words = countWords(noteText(note))
  const convertLabel = t(markdown ? 'Convert to rich text' : 'Convert to markdown')

  const tools = markdown
    ? <MarkdownToolbar onFormat={markdownFormat.applyFormat} />
    : <Toolbar bodyRef={bodyRef} onFormat={saveBody} />
  const readOnlyLabel = <span className="editor__format">{t('Read-only')}</span>
  const modeSwitch = markdown && <ModeSwitch mode={mode} onChange={setMode} />
  const togglePin = () => onChange({ pinned: !note.pinned })
  const more = !readOnly && (
    <MoreMenu
      items={[
        // From 768 px Pin and Share have their own buttons in the bar.
        ...(phone ? [{ label: t('Pin'), checked: note.pinned, onSelect: togglePin }] : []),
        ...(phone && onShare ? [{ label: t('Share'), onSelect: () => onShare(MORE_BUTTON_ID) }] : []),
        { label: convertLabel, onSelect: () => onConvert(MORE_BUTTON_ID) },
        { label: t('Versions'), onSelect: () => onVersions(MORE_BUTTON_ID) },
        { label: t('Delete'), onSelect: () => onDelete(MORE_BUTTON_ID), danger: true },
      ]}
    />
  )
  const count = (
    <p className="editor__count">
      {markdown && <span className="editor__kind">{t('Markdown')}</span>}
      <span>
        <span className="editor__words">{formatNumber(words)}</span> {t(words === 1 ? 'word' : 'words')}
      </span>
    </p>
  )

  return (
    <>
      {!phone && (
        <div className="editor__bar" data-mode={markdown ? mode : undefined}>
          {readOnly ? readOnlyLabel : tools}
          <div className="editor__actions">
            {modeSwitch}
            {!readOnly && (
              <>
                <button
                  type="button"
                  className="button-ghost pin-button"
                  aria-pressed={note.pinned}
                  title={t('Pin')}
                  onClick={togglePin}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M6 2.5h4M7 2.5v4L4.5 9.5h7L9 6.5v-4M8 9.5v4"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="visually-hidden">{t('Pin')}</span>
                </button>
                {onShare && (
                  <button type="button" id={SHARE_BUTTON_ID} className="button-ghost share-button" title={t('Share')} onClick={() => onShare(SHARE_BUTTON_ID)}>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 4h6v6M12 4l-8 8" />
                    </svg>
                    <span className="visually-hidden">{t('Share')}</span>
                  </button>
                )}
                {more}
              </>
            )}
          </div>
        </div>
      )}

      {!phone && banner}

      <div className="pane__body">
        {/* Inside the scrolling page on a phone, where the screen is short. */}
        {phone && notices}
        {phone && banner}
        <article className={markdown ? 'editor editor--markdown' : 'editor'}>
          <div className="editor__dateline">
            <p className="editor__date" title={t('Updated {date}', { date: formatDate(note.updatedAt) })}>
              <span className="visually-hidden">{t('Updated {date}', { date: formatDate(note.updatedAt) })}</span>
              <time dateTime={note.updatedAt} aria-hidden="true">{formatPageDate(note.updatedAt)}</time>
            </p>
            {phone && count}
          </div>

          <div className="editor__heading">
            <label htmlFor="note-title" className="visually-hidden">{t("Title")}</label>
            <textarea
              id="note-title"
              ref={titleRef}
              className="editor__title"
              rows={1}
              placeholder={t("Untitled")}
              readOnly={readOnly}
              value={note.title}
              onChange={(event) => onChange({ title: event.target.value.replace(/\n/g, ' ') })}
              onKeyDown={titleKeyDown}
            />
            {phone && more}
          </div>

          <div className="editor__meta">
            <div className="editor__folder">
              <CategoryMarker tone={tone} />
              <FolderField folder={note.folder} folders={folders} readOnly={readOnly} onMove={onMove} />
            </div>
            <TagsField tags={note.tags} readOnly={readOnly} onChange={(tags) => onChange({ tags })} onLeave={onLeaveTags} />
            {phone ? readOnly && readOnlyLabel : count}
          </div>

          {phone && modeSwitch}

          {markdown ? (
            <MarkdownBody
              body={note.body}
              mode={mode}
              readOnly={readOnly}
              textRef={sourceRef}
              onChange={(body) => onChange({ body })}
              onShortcut={markdownFormat.shortcut}
            />
          ) : (
            <div
              ref={bodyRef}
              className="editor__body"
              contentEditable={!readOnly}
              role="textbox"
              aria-multiline="true"
              aria-readonly={readOnly || undefined}
              aria-label={t("Note")}
              data-placeholder={t("Start writing")}
              onFocus={() => document.execCommand?.('defaultParagraphSeparator', false, 'p')}
              onInput={saveBody}
              onPaste={(event) => {
                event.preventDefault()
                insertTransfer(event.clipboardData)
                saveBody()
              }}
              onDragStart={() => (draggingInside.current = true)}
              onDragEnd={() => (draggingInside.current = false)}
              onDrop={drop}
            />
          )}
        </article>
      </div>

      {/* Preview has nothing to format. */}
      {phone && !readOnly && !(markdown && mode === 'preview') && <div className="editor__dock">{tools}</div>}
    </>
  )
}

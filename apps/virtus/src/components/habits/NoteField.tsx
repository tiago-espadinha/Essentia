import { useState } from 'react'
import { fitsNote } from '../../domain/habits'
import { t } from '../../locale'

/** Fixed text, so it can be translated; it names NOTE_LIMIT. */
export const NOTE_TOO_LONG = 'Keep the note to 280 characters.'

interface NoteFieldProps {
  id: string
  note: string
  label: string
  onNote: (text: string) => void
}

/**
 * A day's note in a history row. Typing stays in the field and saves when it is left or
 * on Enter, so the trimming a stored note gets never eats a space being typed; Escape
 * puts the stored note back. A note over the limit says so and is not saved.
 */
export function NoteField({ id, note, label, onNote }: NoteFieldProps) {
  // null while the field shows the stored note, which a sync may change.
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? note
  const tooLong = !fitsNote(value)
  const errorId = `${id}-error`

  function save() {
    if (draft === null || tooLong) return
    onNote(draft)
    setDraft(null)
  }

  return (
    <div className="history__note">
      <input
        id={id}
        className="input history__note-input"
        value={value}
        placeholder={t('Add a note')}
        // The field is narrow on desktop; the whole note shows on hover.
        title={value || undefined}
        aria-label={label}
        autoComplete="off"
        aria-invalid={tooLong}
        aria-describedby={tooLong ? errorId : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === 'Enter') save()
          if (event.key === 'Escape' && draft !== null) {
            event.preventDefault()
            setDraft(null)
          }
        }}
      />
      {tooLong && <p id={errorId} className="field-error" role="alert">{t(NOTE_TOO_LONG)}</p>}
    </div>
  )
}

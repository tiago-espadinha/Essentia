import { t } from '../../locale'
import { Dialog } from '@essentia/ui'
import { useState, type FormEvent } from 'react'
import { fitsNote, noteOf, type Habit } from '../../domain/habits'
import { NOTE_TOO_LONG } from './NoteField'

interface NoteDialogProps {
  habit: Habit
  /** The day checked in, kept should midnight pass while the dialog is open. */
  day: string
  /** The control that checked the habit in. */
  returnFocusId: string
  onNote: (text: string) => void
  onClose: () => void
}

/**
 * Asks for today's note after a habit with Ask for a note is checked in on Today.
 * It starts with the note the day already has; Skip leaves that note as it is.
 */
export function NoteDialog({ habit, day, returnFocusId, onNote, onClose }: NoteDialogProps) {
  const [text, setText] = useState(() => noteOf(habit, day))
  const [invalid, setInvalid] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!fitsNote(text)) {
      setInvalid(true)
      return
    }
    onNote(text)
    onClose()
  }

  return (
    <Dialog title={t('Note for “{name}”', { name: habit.name })} titleId="note-title" returnFocusId={returnFocusId} onClose={onClose}>
      <form className="dialog__body" onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="note-text">{t('Note')}</label>
          <input
            id="note-text"
            className="input"
            value={text}
            autoComplete="off"
            aria-invalid={invalid}
            aria-describedby={invalid ? 'note-text-hint note-text-error' : 'note-text-hint'}
            onChange={(event) => {
              setText(event.target.value)
              setInvalid(false)
            }}
          />
          <p id="note-text-hint" className="field-hint">{t('Up to 280 characters, on one line.')}</p>
          {invalid && <p id="note-text-error" className="field-error" role="alert">{t(NOTE_TOO_LONG)}</p>}
        </div>
        <div className="dialog__actions">
          <button type="button" className="button-ghost" onClick={onClose}>{t('Skip')}</button>
          <button type="submit" className="button-primary">{t('Save')}</button>
        </div>
      </form>
    </Dialog>
  )
}

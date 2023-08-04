import { t } from '../../locale'
import { useRef, useState, type FormEvent } from 'react'
import { Dialog, HashtagChip, HashtagInput, parseHashtag } from '@essentia/ui'
import { HabitFields } from './HabitFields'
import { askToNotify } from '../../data/notify'
import { EMPTY_FORM, readForm, type FormErrors } from '../../domain/habitForm'
import type { HabitDraft } from '../../domain/habits'
import { LIMITS } from '../../data/sync'

interface NewHabitDialogProps {
  categories: string[]
  /** The header button; App moves focus on to the pill when that button is hidden. */
  returnFocusId: string
  onAdd: (draft: HabitDraft) => void
  onClose: () => void
}

/** Names a new habit (a '#name' word files it under that category) and sets how it repeats and logs. */
export function NewHabitDialog({ categories, returnFocusId, onAdd, onClose }: NewHabitDialogProps) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  // Counts refused submits; each one remounts the alert so it is announced again.
  const [refusals, setRefusals] = useState(0)
  const nameRef = useRef<HTMLInputElement>(null)
  const parsed = parseHashtag(form.name, LIMITS.category)
  const tagged = parsed.tag === null ? null
    : categories.find((name) => name.toLowerCase() === parsed.tag!.toLowerCase()) ?? parsed.tag

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Enter can submit a partly typed time with no change or blur to report it.
    const remindPartial = form.remindPartial || Boolean(event.currentTarget.querySelector<HTMLInputElement>('input[type="time"]')?.validity.badInput)
    if (remindPartial !== form.remindPartial) setForm({ ...form, remindPartial })
    const result = readForm({ ...form, name: parsed.text, category: tagged ?? form.category, remindPartial })
    if (result.errors) {
      setErrors(result.errors)
      setRefusals(refusals + 1)
      if (result.errors.name) nameRef.current?.focus()
      return
    }
    if (result.draft.remindAt) askToNotify()
    onAdd(result.draft)
  }

  return (
    <Dialog title={t('New habit')} titleId="new-habit-title" returnFocusId={returnFocusId} onClose={onClose}>
      <form className="dialog__body" onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="add-habit">{t('Name')}</label>
          <HashtagInput
            inputRef={nameRef}
            id="add-habit"
            className="input"
            value={form.name}
            maxLength={LIMITS.name}
            categories={categories}
            maxTag={LIMITS.category}
            onValueChange={(name) => {
              setForm({ ...form, name })
              setErrors({ ...errors, name: undefined })
            }}
            autoComplete="off"
            aria-invalid={errors.name !== undefined}
            aria-describedby={errors.name ? 'add-habit-error' : undefined}
          />
          <HashtagChip category={tagged} />
          {errors.name && (
            <p key={refusals} id="add-habit-error" className="field-error" role="alert">
              {t(errors.name)}
            </p>
          )}
        </div>
        <HabitFields
          idPrefix="add"
          form={form}
          errors={errors}
          categories={categories}
          onChange={(next) => {
            setForm(next)
            setErrors({ name: errors.name })
          }}
        />
        <div className="dialog__actions">
          <button type="button" className="button-ghost" onClick={onClose}>{t('Cancel')}</button>
          <button type="submit" className="button-primary">{t('Save')}</button>
        </div>
      </form>
    </Dialog>
  )
}

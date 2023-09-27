import { useId, useState } from 'react'
import { Select, useLocale, type SelectOption } from '@essentia/ui'
import { t } from '../../locale'
import { readOpenOn, setOpenOn, OPEN_ON_CHOICES, type OpenOn } from '../../data/startView'
import { VIEW_LABELS } from '../../domain/views'

const labelOf = (choice: OpenOn) => (choice === 'last' ? 'Last view used' : VIEW_LABELS[choice])

/** Which view Virtus opens on, kept in this browser only. */
export function OpenOnSelect() {
  useLocale()
  const id = useId()
  const [choice, setChoice] = useState(readOpenOn)
  const [unsaved, setUnsaved] = useState(false)
  const options: SelectOption<OpenOn>[] = OPEN_ON_CHOICES.map((value) => ({ value, label: t(labelOf(value)) }))
  return (
    <div className="ui-accent">
      <div className="ui-accent__label">
        <label id={`${id}-label`} htmlFor={id}>{t('Open Virtus on')}</label>
        <Select id={id} labelledBy={`${id}-label`} value={choice} options={options}
          describedBy={unsaved ? `${id}-error` : undefined}
          onChange={(next) => { setChoice(next); setUnsaved(!setOpenOn(next)) }} />
      </div>
      <p id={`${id}-error`} role="status" className="ui-accent__error">
        {unsaved ? t('Your browser could not save this choice.') : ''}
      </p>
    </div>
  )
}

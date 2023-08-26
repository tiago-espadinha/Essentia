import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { accents, currentAccent, setAccent, subscribeAccent } from '../domain/accent'
import '../ui.css'

/** The three accents as one group of buttons, each showing its own colour. */
export function AccentSelect() {
  useLocale()
  const id = useId()
  const accent = useSyncExternalStore(subscribeAccent, currentAccent)
  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => subscribeAccent(() => setUnsaved(false)), [])

  return (
    <fieldset className="ui-accent-choice" aria-describedby={unsaved ? `${id}-error` : undefined}>
      <legend>{t('Accent')}</legend>
      <div className="ui-accent-choice__options">
        {accents.map((value) => (
          <button key={value} type="button" aria-pressed={accent === value}
            onClick={() => setUnsaved(!setAccent(value))}>
            <span className="ui-accent-choice__dot" data-swatch={value} aria-hidden="true" />
            {t(value[0]!.toUpperCase() + value.slice(1))}
          </button>
        ))}
      </div>
      <p id={`${id}-error`} role="status" className="ui-accent__error">
        {unsaved ? t('Accent changed for this page. Your browser could not save it.') : ''}
      </p>
    </fieldset>
  )
}

import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { accents, currentAccent, setAccent, subscribeAccent } from '../domain/accent'
import '../ui.css'

// A swatch coloured in with a pen: a wobbly outline, then strokes that leave small gaps.
const BLOB = 'M5.2 0.9C7.4 0.7 9.2 2.4 9 4.8C8.9 7.2 7.2 9.2 4.8 9C2.4 8.9 0.8 7.2 1 4.9C1.2 2.7 2.7 1.2 4.6 1'
const SCRIBBLE = 'M2.6 3.2L7.4 2.4M7.6 3.7L2.2 4.6M2.5 5.5L8 5M7.4 6.2L3.2 7.1M4 7.9L6.6 7.4'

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
            <span className="ui-accent-choice__dot" data-swatch={value} aria-hidden="true">
              <svg viewBox="0 0 10 10" focusable="false"><path d={BLOB} /><path d={SCRIBBLE} /></svg>
            </span>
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

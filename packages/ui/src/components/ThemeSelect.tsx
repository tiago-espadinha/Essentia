import { useEffect, useId, useState } from 'react'
import { useLocale } from '../domain/locale'
import { setTheme, subscribeTheme, type ThemeChoice } from '../domain/theme'
import { useTheme } from '../hooks/useTheme'
import { t } from '../locale'
import '../ui.css'

const choices: { value: ThemeChoice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match system' },
]

/** Light, Dark or Match system as one segmented radio group. */
export function ThemeSelect() {
  useLocale()
  const id = useId()
  const { choice } = useTheme()
  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => subscribeTheme(() => setUnsaved(false)), [])

  return (
    <fieldset className="ui-theme-select" aria-describedby={unsaved ? `${id}-error` : undefined}>
      <legend>{t('Theme')}</legend>
      <div className="ui-segmented">
        {choices.map(({ value, label }) => (
          <label key={value} className="ui-segmented__option">
            <input type="radio" name={id} value={value} checked={choice === value}
              // The sheet opens on Theme when there is no account action before it.
              data-autofocus={choice === value ? '' : undefined}
              onChange={() => setUnsaved(!setTheme(value))} />
            {t(label)}
          </label>
        ))}
      </div>
      <p id={`${id}-error`} role="status" className="ui-accent__error">
        {unsaved ? t('Theme changed for this page. Your browser could not save it.') : ''}
      </p>
    </fieldset>
  )
}

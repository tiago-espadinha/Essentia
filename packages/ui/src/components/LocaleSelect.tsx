import { useEffect, useId, useState } from 'react'
import { setLocale, subscribeLocale, useLocale, type Locale } from '../domain/locale'
import { t } from '../locale'
import { Select, type SelectOption } from './Select'
import '../ui.css'

const LOCALES: readonly SelectOption<Locale>[] = [
  { value: 'en-GB', label: 'English (UK)', lang: 'en-GB' },
  { value: 'pt-PT', label: 'Português (Portugal)', lang: 'pt-PT' },
]

export function LocaleSelect() {
  const id = useId()
  const locale = useLocale()
  const [unsaved, setUnsaved] = useState(false)
  useEffect(() => subscribeLocale(() => setUnsaved(false)), [])
  return (
    <div className="ui-accent">
      <div className="ui-accent__label">
        <label id={`${id}-label`} htmlFor={id}>{t('Language')}</label>
        <Select id={id} labelledBy={`${id}-label`} value={locale} options={LOCALES}
          describedBy={unsaved ? `${id}-error` : undefined}
          onChange={(next) => setUnsaved(!setLocale(next))} />
      </div>
      <p id={`${id}-error`} role="status" className="ui-accent__error">
        {unsaved ? t('Language changed for this page. Your browser could not save it.') : ''}
      </p>
    </div>
  )
}

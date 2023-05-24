import { useId } from 'react'
import { useLocale } from '../domain/locale'
import { t } from '../locale'
import { AccentSelect } from './AccentSelect'
import { LocaleSelect } from './LocaleSelect'
import '../ui.css'

/** Language and Accent, kept in this browser only; no account sync. */
export function Preferences() {
  useLocale()
  const id = useId()
  return (
    <section className="ui-preferences" aria-labelledby={id}>
      <h3 id={id} className="ui-preferences__title">{t('Preferences')}</h3>
      <LocaleSelect />
      <AccentSelect />
      <p className="ui-preferences__note">{t('These choices stay on this device.')}</p>
    </section>
  )
}

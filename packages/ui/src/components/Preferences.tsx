import { useId, type ReactNode } from 'react'
import { useLocale } from '../domain/locale'
import { t } from '../locale'
import { AccentSelect } from './AccentSelect'
import { LocaleSelect } from './LocaleSelect'
import { ThemeSelect } from './ThemeSelect'
import '../ui.css'

/** Theme, Language and Accent, kept in this browser only; no account sync. An app can add its own rows after them. */
export function Preferences({ children }: { children?: ReactNode }) {
  useLocale()
  const id = useId()
  return (
    <section className="ui-preferences" aria-labelledby={id}>
      <h3 id={id} className="ui-preferences__title">{t('On this device')}</h3>
      <p className="ui-preferences__note">{t('Applies to every app in this browser.')}</p>
      <ThemeSelect />
      <LocaleSelect />
      <AccentSelect />
      {children}
    </section>
  )
}

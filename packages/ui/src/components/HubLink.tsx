import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { BackIcon } from './icons'
import '../ui.css'

/** Back to the hub at the site root; every app shows it in its header. */
export function HubLink() {
  useLocale()
  return (
    <a className="ui-hub-link" href="/">
      <BackIcon />
      <span className="visually-hidden">{t('Back to ')}</span>
      <span className="ui-hub-link__label">Essentia</span>
    </a>
  )
}

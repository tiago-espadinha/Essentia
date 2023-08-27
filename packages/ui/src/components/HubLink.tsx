import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { BackIcon } from './icons'
import '../ui.css'

/** Back to the hub at the site root, shown as its arrow; every app shows it in its header. */
export function HubLink() {
  useLocale()
  return (
    <a className="ui-hub-link" href="/">
      <BackIcon />
      <span className="visually-hidden">{t('Back to ')}Essentia</span>
    </a>
  )
}

import { t } from '../locale'
import { useLocale } from '../domain/locale'
import { BackIcon } from './icons'
import '../ui.css'

/**
 * Back to the hub at the site root, shown as its arrow; every app shows it in its header.
 * With `back`, the same arrow steps back inside the app (a page opened from a tab) instead.
 */
export function HubLink({ back }: { back?: { label: string; onClick: () => void } }) {
  useLocale()
  if (back) {
    return (
      <button type="button" className="ui-hub-link" onClick={back.onClick}>
        <BackIcon />
        <span className="visually-hidden">{back.label}</span>
      </button>
    )
  }
  return (
    <a className="ui-hub-link" href="/">
      <BackIcon />
      <span className="visually-hidden">{t('Back to ')}Essentia</span>
    </a>
  )
}

import { formatNumber } from '../domain/locale'
import { t } from '../locale'
import { SearchIcon } from './icons'
import '../ui.css'

/**
 * Desk-shell apps below 1024 px, where the sidebar's filters and the header's Search
 * are hidden: opens the Find sheet; the badge counts the active filters.
 */
export function FindButton({ id, count, onClick }: { /** Lets the sheet give focus back. */ id: string; count: number; onClick: () => void }) {
  return (
    <button id={id} type="button" className="ui-icon-button ui-header-find" title={t('Find')} aria-haspopup="dialog" onClick={onClick}>
      <SearchIcon />
      <span className="visually-hidden">{t('Find')}</span>
      {count > 0 && (
        <span className="ui-filter-count">
          <span className="visually-hidden">, </span>
          {formatNumber(count)}
          <span className="visually-hidden"> {t('active')}</span>
        </span>
      )}
    </button>
  )
}

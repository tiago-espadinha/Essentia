import { t } from '../../locale'

/** What a list says when the filters leave it empty, with the way out. */
export function NothingMatches({ text, onClear }: { text: string; onClear: () => void }) {
  return (
    <div className="empty">
      <p className="empty__title">{t('Nothing matches.')}</p>
      <p className="empty__text">{text}</p>
      <button type="button" className="button-ghost empty__action" onClick={onClear}>{t('Clear filters')}</button>
    </div>
  )
}

import { t } from '../../locale'
import type { ConflictKind } from '../../data/sync'

const CONFLICT_TEXT: Record<ConflictKind, string> = {
  changed: 'Changed on another device.',
  'deleted-there': 'Deleted on another device.',
  'deleted-here': 'You deleted this, but it changed on another device.',
}

interface ConflictNoticeProps {
  kind: ConflictKind
  /** The task's text, naming the two buttons for screen readers. */
  name: string
  onResolve: (keepMine: boolean) => void
}

/** A change from another device waiting for Keep mine or Use theirs. */
export function ConflictNotice({ kind, name, onResolve }: ConflictNoticeProps) {
  return (
    <div className="task__conflict" role="group" aria-label={t('Sync conflict')}>
      <p className="task__conflict-text">{t(CONFLICT_TEXT[kind])}</p>
      <div className="task__conflict-actions">
        <button type="button" className="task__resolve" onClick={() => onResolve(true)}>
          {t('Keep mine')}<span className="visually-hidden"> “{name}”</span>
        </button>
        <button type="button" className="task__resolve" onClick={() => onResolve(false)}>
          {t('Use theirs')}<span className="visually-hidden"> “{name}”</span>
        </button>
      </div>
    </div>
  )
}

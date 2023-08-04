import { formatDate } from '@essentia/ui'
import { t } from '../../locale'
import { badges, type Badge, type BadgeIcon } from '../../domain/badges'
import type { Habit } from '../../domain/habits'

interface BadgeShelfProps {
  habits: Habit[]
  today: string
}

const ICON_PATHS: Record<BadgeIcon | 'lock', string> = {
  leaf: 'M5 15c0-6 4-10 10-10 0 6-4 10-10 10Zm0 0 5-5',
  check: 'm5 10.5 3 3 7-7',
  flame: 'M10 17c-3 0-5-2-5-5 0-3 3-4 3-8 3 1 4 4 4 6 1 0 2-1 2-2 1 1 1 2 1 4 0 3-2 5-5 5Z',
  sun: 'M10 6.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4',
  lock: 'M6 9V7a4 4 0 1 1 8 0v2M5 9h10v8H5z',
}

const PROGRESS: Record<NonNullable<Badge['progress']>['unit'], string> = {
  habits: '{value} of {goal} habits',
  'check-ins': '{value} of {goal} check-ins',
  days: '{value} of {goal} days',
  weeks: '{value} of {goal} weeks',
}

/** "Earned 5 Dec 2026", "3 of 4 weeks" for a locked counted badge, or nothing for a locked yes-or-no one. */
function statusText({ earnedOn, progress }: Badge): string | null {
  if (earnedOn) {
    const date = formatDate(new Date(`${earnedOn}T12:00:00`), { day: 'numeric', month: 'short', year: 'numeric' })
    return t('Earned {date}', { date })
  }
  return progress ? t(PROGRESS[progress.unit], { value: progress.value, goal: progress.goal }) : null
}

export function BadgeShelf({ habits, today }: BadgeShelfProps) {
  const all = badges(habits, today)
  const earned = all.filter((badge) => badge.earnedOn).length

  return (
    <section className="stats__section stats__section--wide" aria-labelledby="stats-badges">
      <div className="section-row">
        <h2 id="stats-badges" className="label">{t("Badges")}</h2>
        <span className="section-row__rule" />
        <span className="label">
          {t('{earned} of {total}', { earned, total: all.length })}
        </span>
      </div>
      <ul className="badges">
        {all.map((badge) => {
          const status = statusText(badge)
          return (
            <li key={badge.id} className={`badge${badge.earnedOn ? '' : ' badge--locked'}`}>
              <svg className="badge__icon" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d={ICON_PATHS[badge.earnedOn ? badge.icon : 'lock']}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="badge__name">{t(badge.name)}</span>
              <span className="badge__description">{t(badge.description)}</span>
              {status && <span className="badge__status">{status}</span>}
              {!badge.earnedOn && <span className="visually-hidden">{t(', not earned yet')}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

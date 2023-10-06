import { Button, formatDate } from '@essentia/ui'
import { useState } from 'react'
import { t } from '../../locale'
import { badges, shortShelf, type Badge, type BadgeIcon } from '../../domain/badges'
import type { Habit } from '../../domain/habits'

interface BadgeShelfProps {
  habits: Habit[]
  today: string
}

const ICON_PATHS: Record<BadgeIcon | 'lock', string> = {
  leaf: 'M5.2 14.8c-.4-6 3.6-9.8 9.8-9.9.2 6.1-3.8 10-9.8 9.9Zm.1-.1 4.9-5.3',
  check: 'm4.8 10.6 3.1 2.8c2-2.3 4.4-4.7 7.2-6.9',
  flame: 'M10 17c-3 0-5-2-5-5 0-3 3-4 3-8 3 1 4 4 4 6 1 0 2-1 2-2 1 1 1 2 1 4 0 3-2 5-5 5Z',
  sun: 'M10 6.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7ZM10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4',
  lock: 'M6.1 9.1C5.8 7 6.2 3.8 10 3.6c3.6.1 4.2 3.2 3.9 5.5M5 9.2c3.4-.3 6.7-.2 10 0-.2 2.7.1 5.3-.1 7.8-3.3.2-6.5.1-9.8 0 .2-2.6 0-5.2-.1-7.8Z',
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

/** How many badges phones show before See all. */
const SHORT_SHELF = 4

/** Every badge; phones hide all but a few until See all opens the whole shelf in place. */
export function BadgeShelf({ habits, today }: BadgeShelfProps) {
  const all = badges(habits, today)
  const earned = all.filter((badge) => badge.earnedOn).length
  const short = shortShelf(all, SHORT_SHELF)
  const [open, setOpen] = useState(false)

  return (
    <section className="stats__section stats__section--wide" aria-labelledby="stats-badges">
      <div className="section-row">
        <h2 id="stats-badges" className="label">{t("Badges")}</h2>
        <span className="section-row__rule" />
        <span className="label">
          {t('{earned} of {total}', { earned, total: all.length })}
        </span>
        <Button variant="text" className="badges__toggle" aria-expanded={open} aria-controls="stats-badge-list" onClick={() => setOpen(!open)}>
          {t(open ? 'Show fewer' : 'See all')}
        </Button>
      </div>
      <ul id="stats-badge-list" className={open ? 'badges' : 'badges badges--short'}>
        {all.map((badge) => {
          const status = statusText(badge)
          return (
            <li key={badge.id} className={`badge${badge.earnedOn ? '' : ' badge--locked'}${short.includes(badge) ? '' : ' badge--extra'}`}>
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

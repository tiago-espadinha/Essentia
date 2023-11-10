import { ChevronLeftIcon, ChevronRightIcon, formatDate, formatNumber, IconButton, TitleRow } from '@essentia/ui'
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { t } from '../../locale'
import { useNarrow } from '../../hooks/useNarrow'
import { useKeyHint } from '../../hooks/useShortcuts'
import { EARLIER_ID, LATER_ID } from '../../domain/views'
import { WEEK, WEEKDAY_NAMES, type Habit } from '../../domain/habits'
import { addMonths, firstMonth, monthDays, monthHeat, monthOf, monthWeeks, type MonthDay } from '../../domain/month'
import { CategoryMarker } from '../common/CategoryMarker'
import { DayEditor } from './DayEditor'
import { HabitDays } from './HabitDays'
import { PeriodNow } from './PeriodNow'
import { longDay } from '../common/cellText'

type Part = 'calendar' | 'habits'

const PARTS: { part: Part; label: string }[] = [
  { part: 'calendar', label: 'Calendar' },
  { part: 'habits', label: 'By habit' },
]

interface MonthViewProps {
  habits: Habit[]
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onShowStats: (habit: Habit) => void
}

const monthTitle = (month: string, style: 'long' | 'short' = 'long') => formatDate(new Date(`${month}-01T12:00:00`), { month: style, year: 'numeric' })

function dayLabel(item: MonthDay) {
  const { done, due } = item.tally
  const parts = [longDay(item.day)]
  if (due > 0) parts.push(t('{done} of {due} done', { done: formatNumber(done), due: formatNumber(due) }))
  if (item.open > 0) parts.push(t('{open} still open', { open: formatNumber(item.open) }))
  if (parts.length === 1) parts.push(t('nothing due'))
  if (item.categories.length > 0) parts.push(t('done in {categories}', { categories: item.categories.join(', ') }))
  return parts.join(', ')
}

interface CalendarProps {
  habits: Habit[]
  month: string
  today: string
  picked: string
  onPick: (day: string, byPointer: boolean) => void
}

/** The month in the heatmap's shades; a past or current day opens its editor, a later one is only drawn. */
function Calendar({ habits, month, today, picked, onPick }: CalendarProps) {
  const days = new Map(monthHeat(habits, month, today).map((item) => [item.day, item]))
  return (
    <table className="month-cal">
      <caption className="visually-hidden">{t('Due habits done each day, {month}', { month: monthTitle(month) })}</caption>
      <thead>
        <tr>
          {WEEK.map((weekday) => (
            <th key={weekday} scope="col">
              <abbr title={t(WEEKDAY_NAMES[weekday])} aria-label={t(WEEKDAY_NAMES[weekday])}>{t(WEEKDAY_NAMES[weekday].slice(0, 3))}</abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthWeeks(month).map((week) => (
          <tr key={week.find(Boolean)}>
            {week.map((day, index) => {
              const item = day && days.get(day)
              if (!item) return <td key={`pad-${index}`} />
              const shade = `month-day month-day--${item.level ?? 'none'}`
              return (
                <td key={item.day}>
                  {item.day > today ? (
                    <span className={`${shade} month-day--later`}>
                      <span className="month-day__date">{formatNumber(Number(item.day.slice(8)))}</span>
                      <span className="visually-hidden">, {t('upcoming')}</span>
                    </span>
                  ) : (
                    <button type="button" className={shade} aria-pressed={item.day === picked} aria-current={item.day === today ? 'date' : undefined} aria-label={dayLabel(item)} onClick={(event) => onPick(item.day, event.detail > 0)}>
                      <span className="month-day__date">{formatNumber(Number(item.day.slice(8)))}</span>
                      <span className="month-day__dots">{item.categories.map((category) => <CategoryMarker key={category} category={category} />)}</span>
                    </button>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Legend() {
  return (
    <p className="month-legend" aria-hidden="true">
      {t('Less')}
      {([0, 1, 2, 3, 4] as const).map((level) => <span key={level} className={`month-legend__swatch month-day--${level}`} />)}
      {t('More')}
    </p>
  )
}

/** Pixels of the editor that must show above the fold for a pick to count as visible. */
const EDITOR_PEEK = 96

/** The day opened with a month: today in this one, the last day in an earlier one. */
const pickFor = (month: string, today: string) => (month === monthOf(today) ? today : monthDays(month).at(-1)!)

/** Any month from the oldest habit's first to this one, a day of it in the editor. On phones the
    calendar and the habits take turns behind a switch. None of these choices is stored. */
export function MonthView({ habits, today, onToggle, onLog, onShowStats }: MonthViewProps) {
  const current = monthOf(today)
  const first = firstMonth(habits, today)
  const [month, setMonth] = useState(current)
  const [picked, setPicked] = useState(today)
  const [part, setPart] = useState<Part>('calendar')
  const hint = useKeyHint()
  const narrow = useNarrow()
  const earlier = useRef<HTMLButtonElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const editor = useRef<HTMLDivElement>(null)

  // Under the calendar the editor can be off screen: a tap or click brings its top into view, so the
  // pick shows. A key press leaves the page still, keeping the focused day in view.
  function pick(day: string, byPointer: boolean) {
    setPicked(day)
    const box = editor.current
    if (!byPointer || !box || box.getBoundingClientRect().top < window.innerHeight - EDITOR_PEEK) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    box.scrollIntoView?.({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }

  // As in Week: an arrow that reaches its end hands focus to the other.
  function show(next: string) {
    flushSync(() => {
      setMonth(next)
      setPicked(pickFor(next, today))
    })
    if (next === first) later.current?.focus()
    if (next === current) earlier.current?.focus()
  }

  return (
    <div className="month-view" data-part={part}>
      {/* Phones shorten the month, so every title fits beside the buttons. */}
      <TitleRow title={monthTitle(month, narrow ? 'short' : 'long')}>
        <PeriodNow label={t('This month')} hidden={month === current} onClick={() => show(current)} />
        <IconButton ref={earlier} id={EARLIER_ID} label={t('Earlier')} {...hint('earlier', t('Earlier'))} icon={<ChevronLeftIcon />} disabled={month <= first} onClick={() => show(addMonths(month, -1))} />
        <IconButton ref={later} id={LATER_ID} label={t('Later')} {...hint('later', t('Later'))} icon={<ChevronRightIcon />} disabled={month >= current} onClick={() => show(addMonths(month, 1))} />
      </TitleRow>
      <div className="month-switch" role="group" aria-label={t('Show')}>
        {PARTS.map(({ part: value, label }) => (
          <button key={value} type="button" className="month-switch__button" aria-pressed={part === value} onClick={() => setPart(value)}>{t(label)}</button>
        ))}
      </div>
      <div className="month">
        <div className="month__calendar">
          <Calendar habits={habits} month={month} today={today} picked={picked} onPick={pick} />
          <Legend />
        </div>
        <div ref={editor} className="month__editor">
          <DayEditor key={picked} habits={habits} day={picked} today={today} onToggle={onToggle} onLog={onLog} onShowStats={onShowStats} />
        </div>
      </div>
      <HabitDays habits={habits} month={month} today={today} title={monthTitle(month)} onShowStats={onShowStats} />
    </div>
  )
}

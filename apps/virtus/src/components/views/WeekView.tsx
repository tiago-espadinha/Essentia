import { Button, ChevronLeftIcon, ChevronRightIcon, currentLocale, formatNumber, IconButton, ReturnIcon, TitleRow } from '@essentia/ui'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { t } from '../../locale'
import { useKeyHint } from '../../hooks/useShortcuts'
import { EARLIER_ID, LATER_ID } from '../../domain/views'
import { addDays, shortDate, weekOf, type Habit } from '../../domain/habits'
import { firstWeek, stripWeeks, weekPercent } from '../../domain/week'
import { WeekTable } from './WeekTable'

interface WeekViewProps {
  habits: Habit[]
  today: string
  onToggle: (id: string, day: string) => void
  onLog: (id: string, day: string, value: number) => void
  onShowStats: (habit: Habit) => void
}

const METER = 'M3 5.4C40 4.3 78 6.1 118 4.9C150 4.1 176 5.7 197 4.7'

/** "30 Nov – 6 Dec 2026", or "10–16 Aug 2022" inside one month. Phones hide the year to keep one line. */
function weekTitle(monday: string) {
  const date = (day: string) => new Date(`${day}T12:00:00`)
  const parts = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).formatRangeToParts(date(monday), date(addDays(monday, 6)))
  // The separator before a year goes with it, so no "/" or "de" is left dangling.
  const yearPart = (i: number) => parts[i].type === 'year' || (parts[i].type === 'literal' && parts[i + 1]?.type === 'year')
  return parts.map((part, i) => yearPart(i) ? <span key={i} className="week-title__year">{part.value}</span> : part.value)
}

/** "78%", heard as "78% done"; a dash with nothing due. */
function RateText({ rate }: { rate: number | null }) {
  if (rate === null) return '—'
  return <>{formatNumber(rate)}%<span className="visually-hidden"> {t('done')}</span></>
}

/** The last ten weeks, each with its completion; the shown one is pressed. */
function WeekStrip({ habits, today, shown, onPick }: { habits: Habit[]; today: string; shown: string; onPick: (monday: string) => void }) {
  const weeks = stripWeeks(today)
  const strip = useRef<HTMLDivElement>(null)

  // Bring the shown week's chip into view, scrolling the strip only and never the page.
  useEffect(() => {
    const chip = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!strip.current || !chip) return
    const { scrollLeft, clientWidth } = strip.current
    if (chip.offsetLeft < scrollLeft) strip.current.scrollLeft = chip.offsetLeft
    else if (chip.offsetLeft + chip.offsetWidth > scrollLeft + clientWidth) strip.current.scrollLeft = chip.offsetLeft + chip.offsetWidth - clientWidth
  }, [shown])

  return (
    <div ref={strip} className="week-strip" role="group" aria-label={t('Recent weeks')}>
      {weeks.map((monday) => {
        const rate = weekPercent(habits, monday, today)
        return (
          <button key={monday} type="button" className="week-strip__chip" aria-pressed={monday === shown} onClick={() => onPick(monday)}>
            <span className="week-strip__label">
              {monday === weeks.at(-1) ? t('This week') : <><span className="visually-hidden">{t('Week of')} </span>{shortDate(monday)}</>}
            </span>
            <svg className="week-strip__meter" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
              <path d={METER} className="week-strip__track" />
              {rate !== null && <path d={METER} pathLength={100} strokeDasharray={`${rate} 100`} className="week-strip__fill" />}
            </svg>
            <span className="week-strip__rate">
              <RateText rate={rate} />
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Any week, Monday first, from the oldest habit's first week to this one. The shown week is not stored. */
export function WeekView({ habits, today, onToggle, onLog, onShowStats }: WeekViewProps) {
  const current = weekOf(today)[0]
  const [monday, setMonday] = useState(current)
  const hint = useKeyHint()
  const earlier = useRef<HTMLButtonElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const first = firstWeek(habits, today)

  // An arrow that reaches its end hands focus to the other, so the keyboard is not dropped.
  // The week is committed first, so the button taking focus is no longer disabled.
  function show(next: string) {
    flushSync(() => setMonday(next))
    if (next === first) later.current?.focus()
    if (next === current) earlier.current?.focus()
  }

  return (
    <>
      <TitleRow title={weekTitle(monday)}>
        {/* Phone: a drawn icon in a slot kept while it is hidden, so the arrows never move. */}
        <Button className="week-today" icon={<span className="week-today__icon"><ReturnIcon /></span>} hidden={monday === current} onClick={() => show(current)}>
          <span className="week-today__label">{t('This week')}</span>
        </Button>
        <IconButton ref={earlier} id={EARLIER_ID} label={t('Earlier')} {...hint('earlier', t('Earlier'))} icon={<ChevronLeftIcon />} disabled={monday <= first} onClick={() => show(addDays(monday, -7))} />
        <IconButton ref={later} id={LATER_ID} label={t('Later')} {...hint('later', t('Later'))} icon={<ChevronRightIcon />} disabled={monday >= current} onClick={() => show(addDays(monday, 7))} />
      </TitleRow>
      <WeekStrip habits={habits} today={today} shown={monday} onPick={setMonday} />
      <WeekTable key={monday} habits={habits} days={weekOf(monday)} today={today} onToggle={onToggle} onLog={onLog} onShowStats={onShowStats} />
    </>
  )
}

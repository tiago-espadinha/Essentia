import { formatNumber } from '@essentia/ui'
import { t } from '../../locale'
import { dailyTarget, formatHabitAmount, isNumeric, periodOf, scheduleOf, shortDate, type Habit } from '../../domain/habits'
import type { TrendWeek } from '../../domain/stats'
import { UnitLine } from '../common/UnitText'

// The plot is drawn in a 100 × 100 box stretched to its slot; strokes keep their width.
const x = (index: number, count: number) => (count > 1 ? (index / (count - 1)) * 100 : 50)
// The goal's label is left out of the axis when it would sit on the top one.
const CROWDED = 0.85

/** A line through each week's figure; weeks with none break it. */
function linePath(points: ({ x: number; y: number } | null)[]) {
  let path = ''
  let drawing = false
  for (const point of points) {
    if (point) path += `${drawing ? 'L' : 'M'}${point.x} ${point.y}`
    drawing = point !== null
  }
  return path
}

/** The chart's title, its goal line and its table's column, by what weeklyTrend measures. */
function measure(habit: Habit): { title: string; goal: number | null; column: string } {
  if (scheduleOf(habit).kind === 'amount_week') return { title: t('Total {unit}, by week', { unit: habit.unit }), goal: habit.target, column: t('Total') }
  if (isNumeric(habit)) return { title: t('Average {unit} a day, by week', { unit: habit.unit }), goal: dailyTarget(habit), column: t('Average a day') }
  if (periodOf(habit) !== 'day') return { title: t('Goal reached, by week'), goal: null, column: t('Done') }
  return { title: t('Due days done, by week'), goal: null, column: t('Done') }
}

/**
 * An amount's weekly average a day or weekly total, or a yes/no habit's weekly share of due
 * days done or of its goal reached, with a hidden table.
 */
export function TrendChart({ habit, weeks }: { habit: Habit; weeks: TrendWeek[] }) {
  const numeric = isNumeric(habit)
  const { title, goal, column } = measure(habit)
  const top = numeric ? Math.max(goal ?? 0, ...weeks.map((week) => week.value ?? 0)) || 1 : 100
  const show = (value: number) => (numeric ? formatHabitAmount(value) : `${formatNumber(value)}%`)
  const y = (value: number) => 100 - (value / top) * 100
  const points = weeks.map((week, index) => (week.value === null ? null : { x: x(index, weeks.length), y: y(week.value) }))
  const ticks = [0, 5, 10, 15].filter((index) => index < weeks.length)

  return (
    <section className="detail__section" aria-labelledby="trend-title">
      <div className="detail__head">
        <h2 id="trend-title" className="detail__title">{title}</h2>
        {goal !== null && <span className="label">{t('Dashed line: goal of {goal}', { goal: formatHabitAmount(goal) })}</span>}
      </div>
      <div className="trend" aria-hidden="true">
        <div className="trend__axis">
          {(goal === null || goal / top < CROWDED) && <span style={{ top: '0%' }}>{show(top)}</span>}
          {goal !== null && <span style={{ top: `${y(goal)}%` }}>{show(goal)}</span>}
          <span style={{ top: '100%' }}>{show(0)}</span>
        </div>
        <svg className="trend__plot" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line className="trend__base" x1="0" x2="100" y1="100" y2="100" />
          {goal !== null && <line className="trend__goal" x1="0" x2="100" y1={y(goal)} y2={y(goal)} />}
          <path className="trend__line" d={linePath(points)} />
          {/* A zero-length segment with round caps draws each week's dot. */}
          <path className="trend__dots" d={points.map((point) => (point ? `M${point.x} ${point.y}h0` : '')).join('')} />
        </svg>
        <div className="trend__ticks">
          {ticks.map((index) => {
            const at = x(index, weeks.length)
            return <span key={index} style={{ left: `${at}%`, transform: `translateX(-${at}%)` }}>{shortDate(weeks[index].start)}</span>
          })}
        </div>
      </div>
      <div className="visually-hidden">
        <table>
          <caption>{t('{title}, last {count} weeks', { title, count: formatNumber(weeks.length) })}</caption>
          <thead>
            <tr>
              <th scope="col">{t('Week of')}</th>
              <th scope="col">{column}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.start}>
                <th scope="row">{shortDate(week.start)}</th>
                <td>{week.value === null ? t(numeric ? 'Nothing logged' : 'Nothing due') : numeric ? <UnitLine figure={show(week.value)} unit={habit.unit} /> : show(week.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

import { currentLocale } from './locale'

/**
 * A week's dates from its Monday: "30 Nov – 6 Dec 2026", or "10–16 Aug 2022" inside one
 * month. Phones hide the year to keep the title row on one line.
 */
export function weekTitle(monday: string) {
  const first = new Date(`${monday}T12:00:00`)
  const last = new Date(first)
  last.setDate(last.getDate() + 6)
  const parts = new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).formatRangeToParts(first, last)
  // The separator before a year goes with it, so no "/" or "de" is left dangling.
  const yearPart = (i: number) => parts[i].type === 'year' || (parts[i].type === 'literal' && parts[i + 1]?.type === 'year')
  return parts.map((part, i) => yearPart(i) ? <span key={i} className="week-title__year">{part.value}</span> : part.value)
}

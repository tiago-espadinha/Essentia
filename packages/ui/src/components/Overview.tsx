import type { ReactNode } from 'react'
import '../ui.css'

interface Figure {
  label: string
  /** Already formatted for the locale. */
  value: string
  caption?: ReactNode
}

/**
 * The figure at the top of a sidebar: mono label, large serif number, muted caption
 * and a 6 px meter. The meter only repeats the text, so it is hidden from assistive tech.
 */
export function OverviewFigure({ label, value, total, caption, progress, line }: Figure & {
  /** Already formatted; shown after the value as "/total" in the muted colour ("3/6"). */
  total?: string
  /** 0 to 1; values outside are clamped. Without it there is no meter. */
  progress?: number
  /**
   * Below 768 px the figure collapses to this one handwritten line and the meter beside it;
   * from 768 px the label, number and caption show as usual. Only one of the two is in the
   * accessibility tree at any width.
   */
  line?: string
}) {
  return (
    <div className={line === undefined ? 'ui-overview' : 'ui-overview ui-overview--line'}>
      {line !== undefined && <p className="ui-overview__line">{line}</p>}
      <p className="ui-overview__label">{label}</p>
      <p className="ui-overview__value">
        {value}
        {total !== undefined && <span className="ui-overview__total">/{total}</span>}
      </p>
      {caption && <p className="ui-overview__caption">{caption}</p>}
      {progress !== undefined && (
        <div className="ui-overview__meter" aria-hidden="true">
          <span style={{ width: `${Math.min(1, Math.max(0, progress)) * 100}%` }} />
        </div>
      )}
    </div>
  )
}

/** Four figures across a wide analytic view (Virtus Stats, Aurum Plan); two by two on phone. */
export function StatStrip({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    // A <dl> has no role that takes a name, so a group carries it.
    <div role="group" aria-label={label}>
      <dl className="ui-stat-strip">
        {figures.map(figure => (
          <div key={figure.label} className="ui-stat-strip__figure">
            <dt className="ui-overview__label">{figure.label}</dt>
            <dd className="ui-stat-strip__value">{figure.value}</dd>
            {figure.caption && <dd className="ui-overview__caption">{figure.caption}</dd>}
          </div>
        ))}
      </dl>
    </div>
  )
}

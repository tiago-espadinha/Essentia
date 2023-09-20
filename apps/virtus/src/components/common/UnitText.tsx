import { Fragment } from 'react'
import { t } from '../../locale'

// A habit's unit (“pages”, “km”) where room is short: a long unit ends in an ellipsis,
// the full text stays in the DOM for screen readers and shows as a title on hover.

/** The unit as its own span, cut with an ellipsis when the room is too short. */
export function UnitText({ unit }: { unit: string }) {
  return <span className="unit-cut" title={unit}>{unit}</span>
}

/** A figure followed by its unit: the figure never shrinks, only the unit is cut. */
export function UnitLine({ figure, unit }: { figure: string; unit: string }) {
  return (
    <span className="unit-line">
      <span className="unit-line__figure">{figure}</span>{' '}
      <UnitText unit={unit} />
    </span>
  )
}

const SLOT = '\u0000'

/** A translated sentence with the unit in it (`{unit}` appears once), the unit cut on its own. */
export function UnitSentence({ template, unit }: { template: string; unit: string }) {
  const [before, after = ''] = t(template, { unit: SLOT }).split(SLOT)
  return (
    <Fragment>
      {before}
      <UnitText unit={unit} />
      {after}
    </Fragment>
  )
}

import '../ui.css'

// A dot someone coloured in with a pen: a wobbly outline, then back-and-forth strokes that leave small gaps and miss the edge.
const OUTLINE = 'M5.2 0.9C7.4 0.7 9.2 2.4 9 4.8C8.9 7.2 7.2 9.2 4.8 9C2.4 8.9 0.8 7.2 1 4.9C1.2 2.7 2.7 1.2 4.6 1'
const SCRIBBLE = 'M2.6 3.2L7.4 2.4M7.6 3.7L2.2 4.6M2.5 5.5L8 5M7.4 6.2L3.2 7.1M4 7.9L6.6 7.4'
// The default category's ring is drawn twice, the second pass slipping off the first.
const RING = 'M5.1 1.4C7.2 1.3 8.6 2.9 8.5 5C8.4 7.1 6.9 8.6 4.9 8.5C2.8 8.4 1.5 6.9 1.5 4.9C1.6 2.9 3 1.5 4.9 1.5M5.4 1.8C7 2 8.2 3.4 8 5.3'

/** A small dot in a category's colour (0 is the neutral ring); decorative, so always beside the category name. */
export function CategoryMarker({ tone }: { tone: number }) {
  return (
    <span className="category-marker" data-category-tone={tone} aria-hidden="true">
      <svg viewBox="0 0 10 10" focusable="false">
        {tone === 0 ? <path d={RING} /> : <><path d={OUTLINE} /><path d={SCRIBBLE} /></>}
      </svg>
    </span>
  )
}

import '../ui.css'

// Slightly uneven loops, like the outlines: the dot is a blob, the default category's ring a hand-drawn circle.
const DOT = 'M4.1 0.6C6.1 0.5 7.5 2 7.4 4C7.3 6.1 5.9 7.5 3.9 7.4C1.9 7.3 0.5 5.9 0.6 3.9C0.7 2 2.2 0.7 4.1 0.6Z'
const RING = 'M4.1 1C5.8 0.9 7 2.2 7 3.9C6.9 5.8 5.7 7 3.9 7C2.2 6.9 1 5.7 1 4C1.1 2.4 2.3 1.1 4.2 1.1'

/** A small dot in a category's colour (0 is the neutral ring); decorative, so always beside the category name. */
export function CategoryMarker({ tone }: { tone: number }) {
  return (
    <span className="category-marker" data-category-tone={tone} aria-hidden="true">
      <svg viewBox="0 0 8 8" focusable="false">
        <path d={tone === 0 ? RING : DOT} />
      </svg>
    </span>
  )
}

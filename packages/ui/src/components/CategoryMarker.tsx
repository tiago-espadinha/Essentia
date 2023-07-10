import '../ui.css'

/** A small dot in a category's colour (0 is the neutral ring); decorative, so always beside the category name. */
export function CategoryMarker({ tone }: { tone: number }) {
  return <span className="category-marker" data-category-tone={tone} aria-hidden="true" />
}

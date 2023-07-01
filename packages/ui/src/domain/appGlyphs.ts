// The suite's app icons as plain data, drawn on a 24 px box with round 1.5
// strokes in currentColor. One source for the React icon and for the static
// favicons and home-screen PNGs (scripts/app-icons.mjs), which is why this
// file holds no JSX.

export type AppGlyphName = 'essentia' | 'folio' | 'acta' | 'virtus' | 'merces'

type Solid = { fill?: 'currentColor' }
export type GlyphPart =
  | ['path', { d: string }]
  | ['rect', { x: number; y: number; width: number; height: number; rx: number } & Solid]
  | ['circle', { cx: number; cy: number; r: number } & Solid]

const dot = (cx: number, cy: number, filled: boolean): GlyphPart =>
  ['circle', filled ? { cx, cy, r: 1.8, fill: 'currentColor' } : { cx, cy, r: 1.8 }]

export const appGlyphs: Record<AppGlyphName, GlyphPart[]> = {
  // A classical column: abacus, capital, three flutes, base.
  essentia: [
    ['path', { d: 'M5 5h14' }],
    ['path', { d: 'M6 5c0 1.5 1 2 2 2h8c1 0 2-.5 2-2' }],
    ['path', { d: 'M8.5 7v11M12 7v11M15.5 7v11' }],
    ['path', { d: 'M6 18h12M5 20.5h14' }],
  ],
  // A ringed notepad with two lines of writing.
  folio: [
    ['rect', { x: 5, y: 5, width: 14, height: 16, rx: 2 }],
    ['path', { d: 'M9 3v4M12 3v4M15 3v4' }],
    ['path', { d: 'M8.5 12h7M8.5 16h4.5' }],
  ],
  // Two task rows, the first one done.
  acta: [
    ['rect', { x: 4, y: 5, width: 4.5, height: 4.5, rx: 1, fill: 'currentColor' }],
    ['path', { d: 'M12 7.25h8' }],
    ['rect', { x: 4, y: 14.5, width: 4.5, height: 4.5, rx: 1 }],
    ['path', { d: 'M12 16.75h8' }],
  ],
  // A week of habit dots, most of them kept.
  virtus: [
    dot(6, 6, true), dot(12, 6, true), dot(18, 6, true),
    dot(6, 12, true), dot(12, 12, true), dot(18, 12, false),
    dot(6, 18, true), dot(12, 18, false), dot(18, 18, false),
  ],
  // Three ridged coins side on, cut short a stroke's width from a face-on euro
  // coin (drawn trimmed rather than masked, so tiles show no seam).
  merces: [
    ['path', { d: 'M10.64 21.5H3.75a2.25 2.25 0 0 1 0-4.5h4.23M4.5 18.4v1.7M7.5 18.4v1.7' }],
    ['path', { d: 'M7.93 16.75H5.25a2.25 2.25 0 0 1 0-4.5h2.94M6 13.65v1.7' }],
    ['path', { d: 'M8.28 12H4.25a2.25 2.25 0 0 1 0-4.5h7.74M5 8.9v1.7M8 8.9v1.7' }],
    ['circle', { cx: 16.5, cy: 15, r: 6.25 }],
    ['path', { d: 'M19.35 12.7a3.1 3.1 0 1 0 0 4.6' }],
    ['path', { d: 'M13.07 14.15h4.6M13.07 15.85h4.6' }],
  ],
}

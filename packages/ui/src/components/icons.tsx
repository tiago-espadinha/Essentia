import type { ReactNode } from 'react'

/**
 * Line icons for the shared parts, drawn by hand like the outlines: 1.5 px strokes
 * in currentColor, hidden from assistive tech. The strokes may overshoot the box.
 */
function LineIcon({ size = 16, view = 16, strokeWidth = 1.5, children }: { size?: number; view?: number; strokeWidth?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${view} ${view}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" overflow="visible">
      {children}
    </svg>
  )
}

const LEFT = 'M10.2 2.8C8.6 4.6 6.9 6.4 5.1 8.1C6.8 9.8 8.5 11.4 10 13.3'
const MINUS = 'M2.6 7.4C5.4 6.8 8.6 7.3 11.5 6.7'

// The back arrow overshoots its tip and leaves the chevron's line ends uneven; the chevron stays as drawn.
const BACK = 'M11 2.2C9 4.4 7 6.2 4.2 8.3C6.7 10.1 8.6 11.7 10.4 14.1'
export const BackIcon = () => <LineIcon><path d={BACK} /></LineIcon>
// The back arrow turned to point up or down, so the vertical arrows match its hand-drawn stroke.
export const ArrowUpIcon = () => <LineIcon><path transform="rotate(90 8 8)" d={BACK} /></LineIcon>
export const ArrowDownIcon = () => <LineIcon><path transform="rotate(-90 8 8)" d={BACK} /></LineIcon>
export const ChevronLeftIcon = () => <LineIcon><path d={LEFT} /></LineIcon>
export const ChevronRightIcon = () => <LineIcon><path d="M5.8 2.8C7.4 4.6 9.1 6.4 10.9 8.1C9.2 9.8 7.5 11.4 6 13.3" /></LineIcon>
export const ChevronUpIcon = () => <LineIcon><path d="M2.8 10.2C4.6 8.6 6.4 6.9 8.1 5.1C9.8 6.8 11.4 8.5 13.3 10" /></LineIcon>
export const ChevronDownIcon = () => <LineIcon><path d="M2.8 5.8C4.6 7.4 6.4 9.1 8.1 10.9C9.8 9.2 11.4 7.5 13.3 6" /></LineIcon>
// Two quick strokes that cross off-centre, each retraced a hair to the side, ends uneven.
export const CloseIcon = () => <LineIcon view={14}><path d="M2.7 2.4C5.3 5.2 8.5 8.1 11.4 11.3M11.2 2.3C8.6 5.6 5.4 8.5 2.5 11.6M3.3 2.9C5.6 5.1 7.9 7.2 10.6 10.6" /></LineIcon>
export const MinusIcon = () => <LineIcon view={14}><path d={MINUS} /></LineIcon>
export const PlusIcon = () => <LineIcon view={14}><path d={`${MINUS}M7.3 2.4C6.9 5.3 7.4 8.6 6.8 11.6`} /></LineIcon>
export const SearchIcon = () => <LineIcon view={18}><path d="M9 2.2C12.2 2.1 14 4.8 13.8 8.2C13.6 11.3 11.2 13.8 7.8 13.6C4.6 13.4 2.1 11 2.3 7.7C2.5 4.6 4.9 2.3 7.6 2.4M12 12.1C13.5 13.6 14.8 14.9 16.6 16.9" /></LineIcon>
export const TickIcon = () => <LineIcon size={12} view={20} strokeWidth={2.1}><path d="M4 10.6C5.4 11.7 6.6 13.1 7.6 15C9.8 10.4 12.6 6.6 17.2 3.2" /></LineIcon>
export const ExternalIcon = () => <LineIcon><path d="M6.1 3.9C8 4.1 10 3.8 12.1 4.1C11.9 6 12.2 8 11.9 10.1M12 4C9.4 6.7 6.7 9.3 4 12.1" /></LineIcon>
// A hand-drawn arrow curling back, for returning to the current period.
export const ReturnIcon = () => <LineIcon><path d="M12.9 3.7C13.1 7.5 10.5 11.3 5.7 11M8.2 8.3C7.2 9.4 6.4 10.2 5.5 11.1C6.5 12 7.4 12.8 8.4 13.8" /></LineIcon>
// Three dots dabbed with a pen: uneven in size and height, none quite round.
export const MoreIcon = () => <LineIcon><path d="M3.3 6.9C4.3 6.7 5.2 7.5 5.1 8.5C5 9.4 4.1 9.9 3.2 9.6C2.3 9.3 2.2 7.5 3.3 6.9ZM8.2 6.2C9.2 6.1 9.9 6.9 9.8 7.8C9.7 8.8 8.7 9.2 7.9 8.9C7.1 8.6 7 6.7 8.2 6.2ZM12.9 7.1C13.8 7 14.4 7.8 14.2 8.6C14.1 9.4 13.2 9.7 12.5 9.4C11.8 9.1 11.8 7.4 12.9 7.1Z" fill="currentColor" strokeWidth="0.9" /></LineIcon>
// The head's loop overshoots where it closes; the shoulders lean, like the search lens.
// The head is a loop that never quite closes, retraced at the neck; the shoulders lean and one side runs longer.
export const AccountIcon = () => <LineIcon size={20} view={20}><path d="M9.3 3.3C12 3 13.9 4.8 13.7 7.2C13.5 9.3 11.9 10.9 9.7 10.7C7.5 10.5 6.2 8.7 6.5 6.6C6.8 4.7 8.5 3.4 10.8 3.6C11.6 3.7 12.3 4.1 12.8 4.7M3 17.6C3.4 14 6.3 11.6 10.2 11.7C13.7 11.8 16 13.7 17 16.8M5.9 12.8C7 12.3 8 12.1 9 12" /></LineIcon>
export const TimerIcon = () => <LineIcon><path d="M8 3.6C11.2 3.4 13.7 5.9 13.5 9.1C13.3 12.2 10.9 14.6 7.8 14.5C4.7 14.4 2.4 11.9 2.6 8.8C2.8 5.9 5 3.7 8.2 3.5M8.1 6.2C7.9 7.2 8.1 8.2 8 9.1C8.7 9.6 9.4 10 10.1 10.6M5.8 1.7C7.2 1.4 8.6 1.6 10.2 1.4" /></LineIcon>
export const ClockIcon = () => <LineIcon><path d="M8.1 2.4C11.3 2.3 13.7 4.8 13.6 8C13.5 11.2 11 13.7 7.8 13.6C4.7 13.5 2.3 11 2.4 7.9C2.5 4.8 4.9 2.5 8 2.5M8 4.8C7.9 6 8.1 6.9 8 8.1C8.9 8.6 9.8 9.1 10.6 9.7" /></LineIcon>

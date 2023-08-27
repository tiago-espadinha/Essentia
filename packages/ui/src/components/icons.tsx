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

export const BackIcon = () => <LineIcon><path d={LEFT} /></LineIcon>
export const ChevronLeftIcon = () => <LineIcon><path d={LEFT} /></LineIcon>
export const ChevronRightIcon = () => <LineIcon><path d="M5.8 2.8C7.4 4.6 9.1 6.4 10.9 8.1C9.2 9.8 7.5 11.4 6 13.3" /></LineIcon>
export const ChevronUpIcon = () => <LineIcon><path d="M2.8 10.2C4.6 8.6 6.4 6.9 8.1 5.1C9.8 6.8 11.4 8.5 13.3 10" /></LineIcon>
export const ChevronDownIcon = () => <LineIcon><path d="M2.8 5.8C4.6 7.4 6.4 9.1 8.1 10.9C9.8 9.2 11.4 7.5 13.3 6" /></LineIcon>
export const CloseIcon = () => <LineIcon view={14}><path d="M3.1 2.9C5.6 5.4 8.4 8.2 11.1 11.1M10.9 2.8C8.4 5.5 5.7 8.3 2.9 11.2" /></LineIcon>
export const MinusIcon = () => <LineIcon view={14}><path d={MINUS} /></LineIcon>
export const PlusIcon = () => <LineIcon view={14}><path d={`${MINUS}M7.3 2.4C6.9 5.3 7.4 8.6 6.8 11.6`} /></LineIcon>
export const SearchIcon = () => <LineIcon view={18}><path d="M8 2.6C11 2.4 13.5 4.9 13.4 7.9C13.3 10.9 10.9 13.4 7.9 13.3C4.9 13.2 2.5 10.8 2.6 7.8C2.7 5 5 2.7 8.2 2.6M12.1 12.3C13.4 13.5 14.7 14.8 16 16.1" /></LineIcon>
export const TickIcon = () => <LineIcon size={12} view={20} strokeWidth={2.1}><path d="M4 10.6C5.4 11.7 6.6 13.1 7.6 15C9.8 10.4 12.6 6.6 17.2 3.2" /></LineIcon>
export const FilterIcon = () => <LineIcon><path d="M2.1 4.2C5.9 3.8 10.1 4.3 13.9 3.9M4.4 8.1C6.8 7.8 9.2 8.2 11.6 7.9M6.9 12.1C7.6 11.9 8.4 12.2 9.1 11.9" /></LineIcon>
export const ExternalIcon = () => <LineIcon><path d="M6.1 3.9C8 4.1 10 3.8 12.1 4.1C11.9 6 12.2 8 11.9 10.1M12 4C9.4 6.7 6.7 9.3 4 12.1" /></LineIcon>
export const MoreIcon = () => <LineIcon><circle cx="3.5" cy="8" r="0.75" /><circle cx="8" cy="8" r="0.75" /><circle cx="12.5" cy="8" r="0.75" /></LineIcon>
export const TimerIcon = () => <LineIcon><path d="M8 3.6C11.2 3.4 13.7 5.9 13.5 9.1C13.3 12.2 10.9 14.6 7.8 14.5C4.7 14.4 2.4 11.9 2.6 8.8C2.8 5.9 5 3.7 8.2 3.5M8.1 6.2C7.9 7.2 8.1 8.2 8 9.1C8.7 9.6 9.4 10 10.1 10.6M5.8 1.7C7.2 1.4 8.6 1.6 10.2 1.4" /></LineIcon>

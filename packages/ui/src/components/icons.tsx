import type { ReactNode } from 'react'

/** Line icons for the shared parts: 1.5 px strokes in currentColor, hidden from assistive tech. */
function LineIcon({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  )
}

export const BackIcon = () => <LineIcon><path d="M10 3 5 8l5 5" /></LineIcon>
export const ChevronLeftIcon = () => <LineIcon><path d="M10 4 6 8l4 4" /></LineIcon>
export const ChevronRightIcon = () => <LineIcon><path d="m6 4 4 4-4 4" /></LineIcon>
export const ChevronUpIcon = () => <LineIcon><path d="m4 10 4-4 4 4" /></LineIcon>
export const ChevronDownIcon = () => <LineIcon><path d="m4 6 4 4 4-4" /></LineIcon>
export const CloseIcon = () => <LineIcon><path d="m4 4 8 8M12 4l-8 8" /></LineIcon>
export const MinusIcon = () => <LineIcon><path d="M3 8h10" /></LineIcon>
export const PlusIcon = () => <LineIcon><path d="M8 3v10M3 8h10" /></LineIcon>
export const SearchIcon = () => <LineIcon><circle cx="7" cy="7" r="4.25" /><path d="m10.25 10.25 3.25 3.25" /></LineIcon>
export const TickIcon = () => <LineIcon size={12}><path d="m3.5 8.5 3 3 6-7" /></LineIcon>
export const FilterIcon = () => <LineIcon><path d="M2.5 4h11M4.5 8h7M6.5 12h3" /></LineIcon>
export const ExternalIcon = () => <LineIcon><path d="M6 4h6v6M12 4l-8 8" /></LineIcon>
export const MoreIcon = () => <LineIcon><circle cx="3.5" cy="8" r="0.75" /><circle cx="8" cy="8" r="0.75" /><circle cx="12.5" cy="8" r="0.75" /></LineIcon>
export const TimerIcon = () => <LineIcon><circle cx="8" cy="9" r="5.5" /><path d="M8 6v3l2 1.5M6 1.5h4" /></LineIcon>

import { createElement } from 'react'
import { appGlyphs, type AppGlyphName } from '../domain/appGlyphs'

/**
 * An app's own icon. Always shown beside the app's name, so it is decorative:
 * hidden from assistive tech, and the name carries the meaning.
 */
export function AppIcon({ name, size = 20 }: { name: AppGlyphName; size?: number }) {
  return (
    <svg className="ui-app-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {appGlyphs[name].map(([tag, attrs], index) => createElement(tag, { key: index, ...attrs }))}
    </svg>
  )
}

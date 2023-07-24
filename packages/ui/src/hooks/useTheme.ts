import { useSyncExternalStore } from 'react'
import { currentTheme, currentThemeChoice, setTheme, subscribeTheme, type Theme, type ThemeChoice } from '../domain/theme'

export function useTheme(): { theme: Theme; choice: ThemeChoice; toggle: () => void } {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme)
  const choice = useSyncExternalStore(subscribeTheme, currentThemeChoice)
  return { theme, choice, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}

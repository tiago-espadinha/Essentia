import type { View } from './views'

export type ShortcutId = 'next' | 'previous' | 'more' | 'less' | 'earlier' | 'later' | 'new' | View | 'help'

interface Shortcut {
  id: ShortcutId
  /** `KeyboardEvent.key`, lower case, so the layout decides which keys to press. */
  key: string
  /** The key as drawn in the dialog and tooltips. */
  label: string
  /** For `aria-keyshortcuts`. */
  aria: string
  description: string
  /** Acts again while the key is held. */
  repeats?: true
}

/** Every single-key shortcut, in the groups the shortcuts dialog shows. */
export const SHORTCUT_GROUPS: { title: string; shortcuts: Shortcut[] }[] = [
  {
    title: 'On Today',
    shortcuts: [
      { id: 'next', key: 'j', label: 'J', aria: 'J', description: 'Next habit', repeats: true },
      { id: 'previous', key: 'k', label: 'K', aria: 'K', description: 'Previous habit', repeats: true },
      { id: 'more', key: '+', label: '+', aria: 'Plus', description: 'One more on the focused habit', repeats: true },
      { id: 'less', key: '-', label: '−', aria: '-', description: 'One less on the focused habit', repeats: true },
    ],
  },
  {
    title: 'In Week, Month and Year',
    shortcuts: [
      { id: 'earlier', key: 'arrowleft', label: '←', aria: 'ArrowLeft', description: 'Earlier' },
      { id: 'later', key: 'arrowright', label: '→', aria: 'ArrowRight', description: 'Later' },
    ],
  },
  {
    title: 'Anywhere',
    shortcuts: [
      { id: 'new', key: 'n', label: 'N', aria: 'N', description: 'New habit' },
      { id: 'today', key: '1', label: '1', aria: '1', description: 'Today' },
      { id: 'week', key: '2', label: '2', aria: '2', description: 'Week' },
      { id: 'month', key: '3', label: '3', aria: '3', description: 'Month' },
      { id: 'year', key: '4', label: '4', aria: '4', description: 'Year' },
      { id: 'stats', key: '5', label: '5', aria: '5', description: 'Stats' },
      { id: 'help', key: '?', label: '?', aria: '?', description: 'Keyboard shortcuts' },
    ],
  },
]

const SHORTCUTS = SHORTCUT_GROUPS.flatMap((group) => group.shortcuts)

export const shortcutFor = (id: ShortcutId): Shortcut => SHORTCUTS.find((shortcut) => shortcut.id === id)!

const TYPING = 'input:not([type="checkbox"]), textarea, select, [contenteditable]:not([contenteditable="false"])'
// Menus and trays are in the page only while open.
const OVERLAYS = 'dialog[open], [role="menu"], [role="listbox"]'

/** Whether ← and → already scroll something here: a focused scroll region, or a box around the focus that overflows sideways. */
function arrowsScroll(target: Element): boolean {
  if (target.matches('[role="region"][tabindex="0"]')) return true
  for (let box: Element | null = target; box && box !== document.body; box = box.parentElement) {
    if (box.scrollWidth > box.clientWidth && /auto|scroll/.test(getComputedStyle(box).overflowX)) return true
  }
  return false
}

/**
 * The shortcut a keydown asks for, or undefined when the key is for something else: typing,
 * composing text, an open dialog or menu, or a combination with Ctrl, Alt, Cmd or AltGr. Shift
 * is allowed, since + and ? need it on many layouts, but not with an arrow.
 */
export function shortcutOf(event: KeyboardEvent): Shortcut | undefined {
  if (event.defaultPrevented || event.isComposing) return undefined
  if (event.ctrlKey || event.altKey || event.metaKey || event.getModifierState('AltGraph')) return undefined
  const shortcut = SHORTCUTS.find(({ key }) => key === event.key.toLowerCase())
  if (!shortcut || (event.repeat && !shortcut.repeats)) return undefined
  if (document.querySelector(OVERLAYS)) return undefined
  const target = event.target instanceof Element ? event.target : document.body
  if (target.closest(TYPING)) return undefined
  if (event.key.startsWith('Arrow') && (event.shiftKey || arrowsScroll(target))) return undefined
  return shortcut
}

import { CATEGORY_TONES, categoryTone, claimTones, toneKey } from '@essentia/ui'
import type { Habit } from './habits'

export { CATEGORY_TONES, categoryTone }

/**
 * Tones for the categories in use. Categories claim hues in the order their
 * first habit was created, starting at the hue their name prefers and moving
 * to the next free one, so up to six categories never share a colour and adding
 * a habit never recolours an existing category. Deleting a category's habits or
 * moving its oldest one elsewhere can free or take a hue and shift later
 * categories. Beyond six, names share hues.
 */
export function categoryTones(habits: readonly Pick<Habit, 'category' | 'createdAt'>[]): (category: string) => number {
  // Code-point order breaks ties, so every locale assigns the same hues.
  const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  const oldestFirst = habits.toSorted((a, b) => byKey(a.createdAt, b.createdAt) || byKey(toneKey(a.category), toneKey(b.category)))
  return claimTones(oldestFirst.map((habit) => habit.category))
}

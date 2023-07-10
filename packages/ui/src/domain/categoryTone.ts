/** Number of shared category marker tokens (`--color-category-1` to `-6`). */
export const CATEGORY_TONES = 6

/** Category names that differ only in case, Unicode form or surrounding spaces share a colour. */
export const toneKey = (category: string) => category.normalize('NFC').trim().toLowerCase()

const DEFAULT_KEY = 'general'

/**
 * The hue a category name prefers: 0 is the neutral default category (General), 1 to 6
 * pick a shared token. Derived from the name alone, so nothing is stored.
 */
export function categoryTone(category: string): number {
  const key = toneKey(category)
  if (key === '' || key === DEFAULT_KEY) return 0
  // FNV-1a, then a murmur3 finaliser: plain FNV clusters short names modulo 6.
  let hash = 0x811c9dc5
  for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  hash ^= hash >>> 16
  return ((hash >>> 0) % CATEGORY_TONES) + 1
}

/** A chosen marker hue, 1 to 6; 0, the neutral ring, belongs to the default category alone. */
export const isTone = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= CATEGORY_TONES

/**
 * Tones for the categories in use. Chosen tones (keyed by `toneKey`) are kept and
 * taken first; the other categories then claim hues in the given order, starting
 * at the hue their name prefers and moving to the next free one, so up to six
 * categories never share a colour. Beyond six, names share hues. The default
 * category stays neutral even when a tone is chosen for it.
 */
export function claimTones(
  order: readonly string[], chosen: ReadonlyMap<string, number> = new Map(),
): (category: string) => number {
  const tones = new Map<string, number>()
  const taken = new Set<number>()
  for (const [key, tone] of chosen) {
    if (key === DEFAULT_KEY || !isTone(tone)) continue
    tones.set(key, tone)
    taken.add(tone)
  }
  for (const category of order) {
    const key = toneKey(category)
    if (tones.has(key)) continue
    const preferred = categoryTone(category)
    let tone = preferred
    if (tone !== 0) {
      for (let step = 1; step < CATEGORY_TONES && taken.has(tone); step++) tone = (tone % CATEGORY_TONES) + 1
      if (taken.has(tone)) tone = preferred
      taken.add(tone)
    }
    tones.set(key, tone)
  }
  return (category) => tones.get(toneKey(category)) ?? categoryTone(category)
}

import { categoryTone, toneKey } from '@essentia/ui'
import { useMemo, useState } from 'react'
import { categoryTones } from '../domain/categoryTotals'
import type { Transaction } from '../domain/transactions'

/** Each category's marker colour, held for the session so it is the same in every view. */
export function useCategoryTones(transactions: Transaction[]): (category: string) => number {
  const [held, setHeld] = useState<ReadonlyMap<string, number>>(new Map())
  const tones = useMemo(() => categoryTones(transactions, held), [transactions, held])
  if (tones.size !== held.size || [...tones].some(([key, tone]) => held.get(key) !== tone)) setHeld(tones)
  return (category) => tones.get(toneKey(category)) ?? categoryTone(category)
}

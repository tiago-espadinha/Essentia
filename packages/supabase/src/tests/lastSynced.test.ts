import { afterEach, describe, expect, it } from 'vitest'
import { clearAccountData } from '../data/accountData'
import { readLastSynced, writeLastSynced } from '../data/lastSynced'

afterEach(() => localStorage.clear())

describe('last synced time', () => {
  it('is kept per app and user', () => {
    writeLastSynced('Virtus', 'ana', 1_000)
    expect(readLastSynced('Virtus', 'ana', 2_000)).toBe(1_000)
    expect(readLastSynced('Virtus', 'bo', 2_000)).toBeNull()
    expect(readLastSynced('Acta', 'ana', 2_000)).toBeNull()
  })

  it.each(['abc', '0', '-5', 'Infinity', ''])('ignores a stored %j', (value) => {
    localStorage.setItem('essentia-last-synced:Virtus:ana', value)
    expect(readLastSynced('Virtus', 'ana', 2_000)).toBeNull()
  })

  it('ignores a time in the future', () => {
    writeLastSynced('Virtus', 'ana', 5_000)
    expect(readLastSynced('Virtus', 'ana', 2_000)).toBeNull()
  })

  it('goes with the account data on sign-out', () => {
    writeLastSynced('Virtus', 'ana', 1_000)
    localStorage.setItem('essentia-theme', 'dark')
    clearAccountData()
    expect(readLastSynced('Virtus', 'ana', 2_000)).toBeNull()
    expect(localStorage.getItem('essentia-theme')).toBe('dark')
  })
})

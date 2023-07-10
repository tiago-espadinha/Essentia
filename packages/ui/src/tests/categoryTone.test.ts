import { describe, expect, it } from 'vitest'
import { categoryTone, claimTones, isTone } from '../domain/categoryTone'

describe('isTone', () => {
  it('accepts the six marker hues only', () => {
    expect([1, 2, 3, 4, 5, 6].every(isTone)).toBe(true)
    for (const bad of [0, 7, 1.5, -1, '1', null, undefined, NaN]) expect(isTone(bad)).toBe(false)
  })
})

describe('claimTones with chosen hues', () => {
  it('keeps chosen hues, and moves a name off a hue already chosen', () => {
    const own = categoryTone('Fitness')
    const tone = claimTones(['Fitness', 'Health'], new Map([['health', own]]))
    expect(tone('Health')).toBe(own)
    expect(tone('Fitness')).not.toBe(own)
  })

  it('leaves General neutral and ignores a hue outside the six', () => {
    const tone = claimTones(['Work'], new Map([['general', 3], ['work', 9]]))
    expect(tone('General')).toBe(0)
    expect(tone('Work')).toBe(categoryTone('Work'))
  })
})

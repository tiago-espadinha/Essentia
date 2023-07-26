import { describe, expect, it } from 'vitest'
import { activeFilters, applyDraft, createHabit, parseTags, queryHabits, TAG_LIMITS, tagCounts, type Habit, type HabitDraft } from '../domain/habits'

const draft = (overrides: Partial<HabitDraft> = {}): HabitDraft => ({ name: 'Read', category: '', days: [], unit: '', target: null, ...overrides })

describe('parseTags', () => {
  it('splits on commas and spaces and drops a leading #', () => {
    expect(parseTags('morning, focus')).toEqual({ tags: ['morning', 'focus'], problem: null })
    expect(parseTags('#morning #focus')).toEqual({ tags: ['morning', 'focus'], problem: null })
    expect(parseTags('  ,, ')).toEqual({ tags: [], problem: null })
  })

  it('stores tags lowercase and drops repeats that differ only in case, keeping the typed order', () => {
    expect(parseTags('Zen, morning, MORNING, #Zen').tags).toEqual(['zen', 'morning'])
  })

  it('allows letters in any script, digits, - and _', () => {
    expect(parseTags('ação deep-work 5k day_2 Ωμέγα')).toEqual({ tags: ['ação', 'deep-work', '5k', 'day_2', 'ωμέγα'], problem: null })
  })

  it('names other characters', () => {
    for (const text of ['c#', 'a.b', 'run!', 'a/b', '☀']) expect(parseTags(text).problem).toBe('characters')
  })

  it('takes 30 characters a tag, counting an accented letter as one', () => {
    expect(parseTags('é'.repeat(TAG_LIMITS.length)).problem).toBeNull()
    expect(parseTags('a'.repeat(TAG_LIMITS.length + 1)).problem).toBe('length')
  })

  it('takes 10 tags, counting repeats once', () => {
    const ten = Array.from({ length: TAG_LIMITS.count }, (_, i) => `t${i}`)
    expect(parseTags([...ten, 'T0'].join(' ')).problem).toBeNull()
    expect(parseTags([...ten, 'eleven'].join(' ')).problem).toBe('count')
  })
})

describe('habit tags', () => {
  const now = new Date('2022-09-19T08:00:00Z')

  it('stores no tags key for a habit without tags', () => {
    expect(createHabit(draft(), now, 'a')).not.toHaveProperty('tags')
    expect(createHabit(draft({ tags: [] }), now, 'a')).not.toHaveProperty('tags')
    expect(createHabit(draft({ tags: ['morning'] }), now, 'a')?.tags).toEqual(['morning'])
  })

  it('replaces the tags on an edit, and clearing them removes the key', () => {
    const tagged = createHabit(draft({ tags: ['morning'] }), now, 'a')!
    expect(applyDraft(tagged, draft({ tags: ['evening', 'focus'] }))?.tags).toEqual(['evening', 'focus'])
    expect(applyDraft(tagged, draft({ tags: [] }))).not.toHaveProperty('tags')
  })
})

describe('tag filter', () => {
  const today = '2022-09-22'
  const habit = (id: string, category: string, tags?: string[]): Habit => ({
    id, name: id, category, createdAt: `2022-09-1${id.length}T08:00:00.000Z`, days: [], unit: '', target: null, log: {}, ...(tags && { tags }),
  })
  const list = [habit('a', 'Mind', ['morning']), habit('bb', 'Mind', ['evening']), habit('ccc', 'Body', ['morning', 'outdoors']), habit('dddd', 'Mind')]
  const ids = (habits: Habit[]) => habits.map((h) => h.id)
  const query = { search: '', category: null, tag: null, sort: 'name' as const }

  it('counts the habits carrying each tag, alphabetically', () => {
    expect(tagCounts(list)).toEqual([{ tag: 'evening', count: 1 }, { tag: 'morning', count: 2 }, { tag: 'outdoors', count: 1 }])
  })

  it('narrows to the habits with the tag, and combines with the category', () => {
    expect(ids(queryHabits(list, { ...query, tag: 'morning' }, today))).toEqual(['a', 'ccc'])
    expect(ids(queryHabits(list, { ...query, category: 'Mind', tag: 'morning' }, today))).toEqual(['a'])
    expect(ids(queryHabits(list, { ...query, category: 'Body', tag: 'evening' }, today))).toEqual([])
  })

  it('finds habits by tag in search, and counts the tag as a filter', () => {
    expect(ids(queryHabits(list, { ...query, search: 'OUTDO' }, today))).toEqual(['ccc'])
    expect(activeFilters({ ...query, category: 'Mind', tag: 'morning' })).toBe(2)
  })
})

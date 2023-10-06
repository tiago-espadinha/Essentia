import { describe, expect, it } from 'vitest'
import { badges, shortShelf } from '../domain/badges'
import { daysBetween, type Habit } from '../domain/habits'

// A Monday.
const today = '2022-08-15'

function habit(id: string, overrides: Partial<Habit> = {}): Habit {
  return {
    id,
    name: id,
    category: 'General',
    createdAt: new Date(2022, 7, 10, 9).toISOString(),
    days: [],
    unit: '',
    target: null,
    log: {},
    ...overrides,
  }
}

const created = (day: string) => new Date(`${day}T09:00:00`).toISOString()
const earned = (habits: Habit[]) => badges(habits, today).filter((badge) => badge.earnedOn).map((badge) => badge.id)
const badge = (habits: Habit[], id: string) => badges(habits, today).find((item) => item.id === id)!
const earnedOn = (habits: Habit[], id: string) => badge(habits, id).earnedOn
const progress = (habits: Habit[], id: string) => badge(habits, id).progress?.value
const checked = (...days: string[]) => Object.fromEntries(days.map((day) => [day, 1]))
const everyOther = (from: string, to: string) => daysBetween(from, to).filter((_, i) => i % 2 === 0)

describe('badges', () => {
  it('shortens the shelf to the latest earned, then locked ones in shelf order', () => {
    const item = (id: string, earnedOn: string | null) => ({ id, name: id, description: '', icon: 'leaf' as const, earnedOn })
    const ids = (all: ReturnType<typeof item>[]) => shortShelf(all, 4).map(({ id }) => id)
    expect(ids([item('a', '2022-08-01'), item('b', '2022-08-05'), item('c', null), item('d', '2022-08-09'), item('e', '2022-08-05'), item('f', '2022-08-02')])).toEqual(['d', 'b', 'e', 'f'])
    expect(ids([item('a', null), item('b', '2022-08-05'), item('c', null), item('d', null), item('e', null)])).toEqual(['b', 'a', 'c', 'd'])
  })

  it('lists all fifteen, earns nothing without habits, and counts from zero', () => {
    const all = badges([], today)
    expect(all).toHaveLength(15)
    expect(earned([])).toEqual([])
    expect(all.filter((item) => item.progress).map((item) => [item.id, item.progress!.value, item.progress!.goal, item.progress!.unit])).toEqual([
      ['five-habits', 0, 5, 'habits'],
      ['10-check-ins', 0, 10, 'check-ins'],
      ['50-check-ins', 0, 50, 'check-ins'],
      ['100-check-ins', 0, 100, 'check-ins'],
      ['3-day-streak', 0, 3, 'days'],
      ['7-day-streak', 0, 7, 'days'],
      ['30-day-streak', 0, 30, 'days'],
      ['steady-weeks', 0, 4, 'weeks'],
      ['every-other-day', 0, 30, 'days'],
    ])
  })

  it('dates the habit badges by the first and fifth habit to start', () => {
    const habits = ['2022-08-03', '2022-08-01', '2022-08-07', '2022-08-05'].map((day, i) => habit(`h${i}`, { createdAt: created(day) }))
    expect(earnedOn(habits, 'first-habit')).toBe('2022-08-01')
    expect(earnedOn(habits, 'five-habits')).toBeNull()
    expect(progress(habits, 'five-habits')).toBe(4)
    // An earlier logged day moves a habit's start back.
    const fifth = habit('h4', { createdAt: created('2022-08-12'), log: checked('2022-08-06') })
    expect(earnedOn([...habits, fifth], 'five-habits')).toBe('2022-08-07')
  })

  it('dates check-in badges by the day of the 1st, 10th, 50th and 100th, counting bonus days', () => {
    const days = daysBetween('2022-06-01', '2022-07-20')
    const many = [habit('a', { log: checked(...days.slice(0, 30)) }), habit('b', { days: [1], log: checked(...days.slice(0, 20)) })]
    expect(earnedOn(many, 'first-check-in')).toBe('2022-06-01')
    // Both habits log June 1 to 5, so the 10th check-in falls on June 5.
    expect(earnedOn(many, '10-check-ins')).toBe('2022-06-05')
    expect(earnedOn(many, '50-check-ins')).toBe('2022-06-30')
    expect(earnedOn(many, '100-check-ins')).toBeNull()
    expect(progress(many, '100-check-ins')).toBe(50)
    expect(progress(many, '10-check-ins')).toBe(10)
  })

  it('dates streak badges by the day one daily habit reached the run', () => {
    const run = habit('a', { log: checked('2022-08-10', '2022-08-11', '2022-08-12') })
    expect(earnedOn([run], '3-day-streak')).toBe('2022-08-12')
    expect(earnedOn([run], '7-day-streak')).toBeNull()
    expect(progress([run], '7-day-streak')).toBe(3)
    // Two habits with two days each do not make one run of three.
    const split = [habit('b', { log: checked('2022-08-10', '2022-08-11') }), habit('c', { log: checked('2022-08-12', '2022-08-13') })]
    expect(progress(split, '3-day-streak')).toBe(2)
  })

  it('dates a perfect day by the first day every habit due was done', () => {
    const a = habit('a', { log: checked('2022-08-12', '2022-08-13') })
    const weekend = habit('b', { days: [0, 6], log: {} })
    // The 12th is a Friday: only "a" is due, and it is done. The 13th misses "b".
    expect(earnedOn([a, weekend], 'perfect-day')).toBe('2022-08-12')
    expect(earned([a, habit('c')])).not.toContain('perfect-day')
  })

  it('counts today as perfect only once everything due is done', () => {
    expect(earned([habit('a', { log: checked(today) }), habit('b')])).not.toContain('perfect-day')
    expect(earnedOn([habit('a', { log: checked(today) }), habit('b', { log: checked(today) })], 'perfect-day')).toBe(today)
  })

  describe('steady weeks', () => {
    const weekly = (log: Record<string, number>) =>
      habit('w', { createdAt: created('2022-07-04'), schedule: { kind: 'times_week', times: 2 }, log })

    it('is earned the day a weekly target is met for the fourth week running', () => {
      const habits = [weekly(checked('2022-07-04', '2022-07-05', '2022-07-11', '2022-07-12', '2022-07-18', '2022-07-19', '2022-07-25', '2022-07-27'))]
      expect(earnedOn(habits, 'steady-weeks')).toBe('2022-07-27')
    })

    it('starts over after a missed week and shows the longest run', () => {
      const habits = [weekly(checked('2022-07-04', '2022-07-05', '2022-07-11', '2022-07-12', '2022-07-18', '2022-07-25', '2022-07-26'))]
      expect(earnedOn(habits, 'steady-weeks')).toBeNull()
      expect(progress(habits, 'steady-weeks')).toBe(2)
    })

    it('lets an unmet part first week lead into the run', () => {
      const late = habit('w', {
        createdAt: created('2022-07-06'),
        schedule: { kind: 'times_week', times: 2 },
        log: checked('2022-07-06', '2022-07-11', '2022-07-12', '2022-07-18', '2022-07-19', '2022-07-25', '2022-07-26', '2022-08-01', '2022-08-02'),
      })
      expect(earnedOn([late], 'steady-weeks')).toBe('2022-08-02')
    })

    it('ignores daily habits', () => {
      expect(earnedOn([habit('d', { createdAt: created('2022-07-04'), log: checked(...daysBetween('2022-07-04', today)) })], 'steady-weeks')).toBeNull()
    })
  })

  describe('full measure', () => {
    const amount = (log: Record<string, number>) =>
      habit('m', { createdAt: created('2022-08-01'), unit: 'min', target: 100, schedule: { kind: 'amount_week' }, log })

    it('is earned the day a weekly amount reaches its goal', () => {
      expect(earnedOn([amount({ '2022-08-01': 60, '2022-08-03': 50 })], 'full-measure')).toBe('2022-08-03')
    })

    it('counts the open week once met, and adds decimals as the week does', () => {
      expect(earnedOn([amount({ [today]: 100 })], 'full-measure')).toBe(today)
      const decimal = habit('d', { createdAt: created('2022-08-01'), unit: 'km', target: 0.8, schedule: { kind: 'amount_week' }, log: { '2022-08-01': 0.7, '2022-08-02': 0.1 } })
      expect(earnedOn([decimal], 'full-measure')).toBe('2022-08-02')
    })

    it('is locked while no week reaches it', () => {
      expect(earnedOn([amount({ '2022-08-01': 60, '2022-08-08': 50 })], 'full-measure')).toBeNull()
      expect(badge([], 'full-measure').progress).toBeUndefined()
    })
  })

  describe('every other day', () => {
    const every = (log: Record<string, number>) =>
      habit('e', { createdAt: created('2022-07-01'), schedule: { kind: 'every', every: 2, from: '2022-07-01' }, log })

    it('is earned once an every-few-days run covers 30 days', () => {
      // July 1 to 29, every other day: 15 due days done, 30 days covered.
      expect(earnedOn([every(checked(...everyOther('2022-07-01', '2022-07-29')))], 'every-other-day')).toBe('2022-07-29')
    })

    it('counts the days the longest run covers until then', () => {
      const habits = [every(checked(...everyOther('2022-07-01', '2022-07-27')))]
      expect(earnedOn(habits, 'every-other-day')).toBeNull()
      expect(progress(habits, 'every-other-day')).toBe(28)
    })
  })

  describe('month made', () => {
    it('is earned the day a times-a-month goal is met', () => {
      const monthly = habit('t', { createdAt: created('2022-07-01'), schedule: { kind: 'times_month', times: 2 }, log: checked('2022-07-05', '2022-07-20') })
      expect(earnedOn([monthly], 'month-made')).toBe('2022-07-20')
    })

    it('is earned the day an on-day-N habit is done on its day', () => {
      const onDay = habit('d', { createdAt: created('2022-07-01'), schedule: { kind: 'month_day', day: 10 }, log: checked('2022-07-09', '2022-08-10') })
      expect(earnedOn([onDay], 'month-made')).toBe('2022-08-10')
    })

    it('counts the open month once met', () => {
      const monthly = habit('t', { createdAt: created('2022-08-01'), schedule: { kind: 'times_month', times: 1 }, log: checked('2022-08-03') })
      expect(earnedOn([monthly], 'month-made')).toBe('2022-08-03')
    })

    it('is locked while no month is met', () => {
      const monthly = habit('t', { createdAt: created('2022-07-01'), schedule: { kind: 'times_month', times: 2 }, log: checked('2022-07-05', '2022-08-05') })
      expect(earnedOn([monthly], 'month-made')).toBeNull()
    })
  })

  describe('perfect week', () => {
    const daily = (from: string, to: string, skip = '') =>
      habit('a', { createdAt: created(from), log: checked(...daysBetween(from, to).filter((day) => day !== skip)) })

    it('is earned on the Sunday of a week with every due habit done every day', () => {
      expect(earnedOn([daily('2022-08-01', '2022-08-07')], 'perfect-week')).toBe('2022-08-07')
    })

    it('is locked by a missed day, and by the week still open', () => {
      expect(earnedOn([daily('2022-08-01', '2022-08-07', '2022-08-03')], 'perfect-week')).toBeNull()
      expect(earnedOn([daily('2022-08-15', '2022-08-15')], 'perfect-week')).toBeNull()
    })

    it('needs every weekly goal begun before the week met', () => {
      const weekly = habit('w', { createdAt: created('2022-07-25'), schedule: { kind: 'times_week', times: 3 }, log: checked('2022-08-02') })
      expect(earnedOn([daily('2022-08-01', '2022-08-07'), weekly], 'perfect-week')).toBeNull()
      weekly.log = checked('2022-08-02', '2022-08-03', '2022-08-04')
      expect(earnedOn([daily('2022-08-01', '2022-08-07'), weekly], 'perfect-week')).toBe('2022-08-07')
    })

    it('leaves out a weekly goal begun part way through the week', () => {
      const weekly = habit('w', { createdAt: created('2022-08-03'), schedule: { kind: 'times_week', times: 3 } })
      expect(earnedOn([daily('2022-08-01', '2022-08-07'), weekly], 'perfect-week')).toBe('2022-08-07')
    })
  })
})

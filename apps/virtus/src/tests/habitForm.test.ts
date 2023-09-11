import { describe, expect, it } from 'vitest'
import { EMPTY_FORM, formOf, readForm, type HabitForm } from '../domain/habitForm'

describe('habit form', () => {
  it('reads a yes/no daily habit', () => {
    expect(readForm({ ...EMPTY_FORM, name: 'Stretch', days: [1] })).toEqual({
      draft: { name: 'Stretch', category: '', days: [], unit: '', target: null },
    })
  })

  it('reads a numeric habit on some days', () => {
    const form: HabitForm = { ...EMPTY_FORM, name: 'Read', repeat: 'some', days: [1, 3], numeric: true, unit: 'pages', target: '20' }
    expect(readForm(form)).toEqual({
      draft: { name: 'Read', category: '', days: [1, 3], unit: 'pages', target: 20 },
    })
    expect(readForm({ ...form, days: [1], target: ' ' })).toMatchObject({ draft: { target: null } })
  })

  it('drops numeric settings when the habit is yes/no', () => {
    expect(readForm({ ...EMPTY_FORM, name: 'Walk', unit: 'km', target: '5' })).toMatchObject({ draft: { unit: '', target: null } })
  })

  it('reads a target like a logged amount', () => {
    const form: HabitForm = { ...EMPTY_FORM, name: 'Read', numeric: true, unit: 'pages' }
    const target = (text: string) => readForm({ ...form, target: text })
    expect(target('1,5')).toMatchObject({ draft: { target: 1.5 } })
    expect(target('1.5')).toMatchObject({ draft: { target: 1.5 } })
    expect(target(' 2 ')).toMatchObject({ draft: { target: 2 } })
    expect(target('')).toMatchObject({ draft: { target: null } })
    for (const bad of ['abc', '-2', '0', '1.234', '1e3']) {
      expect(target(bad)).toEqual({ errors: { target: 'Use a number above zero, or leave it empty.' } })
    }
  })

  it('keeps a unit to 15 characters and a target below a million', () => {
    const form: HabitForm = { ...EMPTY_FORM, name: 'Read', numeric: true, unit: 'pages' }
    expect(readForm({ ...form, unit: 'x'.repeat(15) })).toHaveProperty('draft')
    expect(readForm({ ...form, unit: 'x'.repeat(16) })).toEqual({ errors: { unit: 'Keep the unit to 15 characters.' } })
    expect(readForm({ ...form, target: '999999' })).toMatchObject({ draft: { target: 999_999 } })
    expect(readForm({ ...form, target: '999999.01' })).toEqual({ errors: { target: 'Use a number up to 999,999.' } })
    expect(readForm({ ...form, repeat: 'amount_week', target: '1000000' })).toEqual({ errors: { target: 'Use a number up to 999,999.' } })
  })

  it('reports each missing or invalid field', () => {
    expect(readForm({ ...EMPTY_FORM, repeat: 'some', numeric: true, target: '-2' })).toEqual({
      errors: {
        name: 'Name the habit first.',
        days: 'Pick at least one day.',
        unit: 'Name the unit, like pages or minutes.',
        target: 'Use a number above zero, or leave it empty.',
      },
    })
    expect(readForm({ ...EMPTY_FORM, name: 'Read', numeric: true, unit: 'pages', target: 'ten' })).toMatchObject({
      errors: { target: expect.any(String) },
    })
  })

  it('reads tags, and names the rule they break', () => {
    expect(readForm({ ...EMPTY_FORM, name: 'Read', tags: '#Morning, focus morning' })).toMatchObject({ draft: { tags: ['morning', 'focus'] } })
    expect(readForm({ ...EMPTY_FORM, name: 'Read', tags: ' , ' })).not.toHaveProperty('draft.tags')
    expect(readForm({ ...EMPTY_FORM, name: 'Read', tags: 'c#' })).toEqual({ errors: { tags: 'Use letters, digits, - or _ in a tag.' } })
    expect(readForm({ ...EMPTY_FORM, name: 'Read', tags: 'x'.repeat(31) })).toEqual({ errors: { tags: 'Keep each tag to 30 characters.' } })
    expect(readForm({ ...EMPTY_FORM, name: 'Read', tags: 'a b c d e f g h i j k' })).toEqual({ errors: { tags: 'Use up to 10 tags.' } })
  })

  it('fills the tags from a habit, joined with commas', () => {
    const habit = { id: 'a', name: 'Read', category: 'Learning', createdAt: '2022-08-15T08:00:00.000Z', days: [], tags: ['morning', 'focus'], unit: '', target: null, log: {} }
    expect(formOf(habit).tags).toBe('morning, focus')
  })

  it('fills the form from a habit', () => {
    const habit = {
      id: 'a',
      name: 'Read',
      category: 'Learning',
      createdAt: '2022-08-15T08:00:00.000Z',
      days: [],
      unit: 'pages',
      target: 20,
      log: {},
    }
    expect(formOf(habit)).toEqual({
      name: 'Read',
      category: 'Learning',
      tags: '',
      repeat: 'every_day',
      days: [],
      timesWeek: '3',
      every: '2',
      from: '',
      monthly: 'times',
      timesMonth: '4',
      monthDay: '1',
      numeric: true,
      unit: 'pages',
      target: '20',
      askNote: false,
      showTimer: false,
      remindAt: '',
      remindPartial: false,
    })
  })

  describe('schedules', () => {
    const TODAY = '2022-08-17'
    const named = { ...EMPTY_FORM, name: 'Run' }
    const draftOf = (form: HabitForm) => {
      const result = readForm(form, TODAY)
      if (result.errors) throw new Error(JSON.stringify(result.errors))
      return result.draft
    }

    it('leaves the schedule out for every day and chosen days, as before schedules', () => {
      expect(draftOf(named)).not.toHaveProperty('schedule')
      expect(draftOf({ ...named, repeat: 'some', days: [1] })).not.toHaveProperty('schedule')
    })

    it('reads each kind with its own settings and no weekdays', () => {
      const days = { days: [1, 3] as HabitForm['days'] }
      expect(draftOf({ ...named, ...days, repeat: 'times_week', timesWeek: ' 3 ' })).toMatchObject({ days: [], schedule: { kind: 'times_week', times: 3 } })
      expect(draftOf({ ...named, repeat: 'every_few', every: '3', from: '2022-08-01' })).toMatchObject({ schedule: { kind: 'every', every: 3, from: '2022-08-01' } })
      expect(draftOf({ ...named, repeat: 'every_few', every: '2' })).toMatchObject({ schedule: { kind: 'every', every: 2, from: TODAY } })
      expect(draftOf({ ...named, repeat: 'amount_week', numeric: true, unit: 'km', target: '20' })).toMatchObject({ schedule: { kind: 'amount_week' }, unit: 'km', target: 20 })
      expect(draftOf({ ...named, repeat: 'monthly', timesMonth: '10' })).toMatchObject({ schedule: { kind: 'times_month', times: 10 } })
      expect(draftOf({ ...named, repeat: 'monthly', monthly: 'day', monthDay: '31' })).toMatchObject({ schedule: { kind: 'month_day', day: 31 } })
    })

    it('refuses counts outside each kind’s bounds', () => {
      const errorsOf = (form: HabitForm) => readForm(form, TODAY).errors
      for (const timesWeek of ['0', '7', '2.5', '', 'three']) {
        expect(errorsOf({ ...named, repeat: 'times_week', timesWeek })).toEqual({ times: 'Use a whole number from 1 to 6.' })
      }
      for (const every of ['1', '366']) {
        expect(errorsOf({ ...named, repeat: 'every_few', every })).toEqual({ every: 'Use a whole number from 2 to 365.' })
      }
      expect(errorsOf({ ...named, repeat: 'every_few', from: '1999-12-31' })).toEqual({ from: 'Pick the day it starts.' })
      expect(errorsOf({ ...named, repeat: 'monthly', timesMonth: '32' })).toEqual({ month: 'Use a whole number from 1 to 31.' })
      expect(errorsOf({ ...named, repeat: 'monthly', monthly: 'day', monthDay: '0' })).toEqual({ month: 'Use a whole number from 1 to 31.' })
    })

    it('needs the amount kind and a goal for a weekly amount', () => {
      expect(readForm({ ...named, repeat: 'amount_week' }, TODAY).errors).toEqual({ repeat: 'A weekly amount needs An amount under Log as.' })
      expect(readForm({ ...named, repeat: 'amount_week', numeric: true, unit: 'km' }, TODAY).errors).toEqual({ target: 'Set the goal for the week.' })
    })

    it('fills the form from each kind, keeping the other kinds’ defaults', () => {
      const base = { id: 'a', name: 'Run', category: 'General', createdAt: '2022-08-15T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
      expect(formOf({ ...base, days: [2] })).toMatchObject({ repeat: 'some', days: [2] })
      expect(formOf({ ...base, schedule: { kind: 'times_week', times: 4 } })).toMatchObject({ repeat: 'times_week', timesWeek: '4', every: '2' })
      expect(formOf({ ...base, schedule: { kind: 'every', every: 3, from: '2022-08-01' } })).toMatchObject({ repeat: 'every_few', every: '3', from: '2022-08-01' })
      expect(formOf({ ...base, unit: 'km', target: 20, schedule: { kind: 'amount_week' } })).toMatchObject({ repeat: 'amount_week', numeric: true, target: '20' })
      expect(formOf({ ...base, schedule: { kind: 'times_month', times: 8 } })).toMatchObject({ repeat: 'monthly', monthly: 'times', timesMonth: '8' })
      expect(formOf({ ...base, schedule: { kind: 'month_day', day: 15 } })).toMatchObject({ repeat: 'monthly', monthly: 'day', monthDay: '15' })
    })

    it('round-trips each kind through the form', () => {
      const base = { id: 'a', name: 'Run', category: 'General', createdAt: '2022-08-15T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
      const schedules = [
        { kind: 'times_week', times: 4 },
        { kind: 'every', every: 3, from: '2022-08-01' },
        { kind: 'times_month', times: 8 },
        { kind: 'month_day', day: 15 },
      ] as const
      for (const schedule of schedules) expect(draftOf(formOf({ ...base, schedule }))).toMatchObject({ schedule })
    })
  })
})

describe('Ask for a note', () => {
  it('is off by default, reads into the draft when on, and comes back from the habit', () => {
    expect(EMPTY_FORM.askNote).toBe(false)
    expect(readForm({ ...EMPTY_FORM, name: 'Read' })).not.toHaveProperty('draft.askNote')
    expect(readForm({ ...EMPTY_FORM, name: 'Read', askNote: true })).toMatchObject({ draft: { askNote: true } })
    const habit = { id: 'a', name: 'Read', category: 'General', createdAt: '2022-08-15T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
    expect(formOf({ ...habit, askNote: true }).askNote).toBe(true)
    expect(formOf(habit).askNote).toBe(false)
  })
})

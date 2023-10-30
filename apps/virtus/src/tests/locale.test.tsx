import { act } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { setLocale } from '@essentia/ui'
import { EMPTY_FORM, readForm } from '../domain/habitForm'
import { describeDays, formatAmountShort, formatAverage, formatHabitAmount, shortDate, weekOf } from '../domain/habits'
import { messages } from '../locale'
import { STORAGE_KEY } from '../data/storage'
import { $, addHabit, buttonNamed, optionsOf, pick, click, habitNames, openNewHabit, renderApp, setupApp, submit, type, editHabit, deleteHabit } from './testing'

setupApp()
afterEach(() => setLocale('en-GB'))
const locale = (value: 'en-GB' | 'pt-PT') => act(() => { setLocale(value) })

describe('Portuguese habits', () => {
  it('creates, edits, deletes and restores user content without translating stored categories', () => {
    locale('pt-PT')
    renderApp()
    expect($('#empty-title').textContent).toBe('Ainda não há hábitos.')
    addHabit('Read in English')
    expect(habitNames()).toEqual(['Read in English'])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)[0].category).toBe('General')
    editHabit('Read in English', 'Editar hábito')
    type($<HTMLInputElement>('#edit-name'), 'Ler mais')
    click(buttonNamed('Guardar'))
    deleteHabit('Ler mais', 'Eliminar')
    expect($('.toasts').textContent).toContain('«Ler mais» e o respetivo histórico foram eliminados.')
    click(buttonNamed('Anular'))
    expect(habitNames()).toEqual(['Ler mais'])
  })

  it('leaves no dangling separator in Week’s title once the year is hidden on phones', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'a', name: 'Run', category: 'General', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }]))
    locale('pt-PT')
    renderApp()
    click(buttonNamed('Semana'))
    const title = $('h1').cloneNode(true) as HTMLElement
    title.querySelectorAll('.week-title__year').forEach((year) => year.remove())
    expect(title.textContent!.trim()).toMatch(/[\p{L}.\d]$/u)
    expect(title.textContent).not.toMatch(/\bde\s*$/)
    expect($('h1').textContent).toMatch(/2022/)
  })

  it('labels the habit strength and its waiting state', () => {
    const base = { category: 'General', days: [], unit: '', target: null }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { ...base, id: 'a', name: 'Run', createdAt: '2022-08-01T08:00:00.000Z', log: { '2022-08-14': 1 } },
      { ...base, id: 'b', name: 'Read', createdAt: '2022-08-13T08:00:00.000Z', log: {} },
    ]))
    locale('pt-PT')
    renderApp()
    const strengthFigure = () => document.querySelectorAll('.ui-stat-strip__figure')[2].textContent
    click($('#habit-a-stats'))
    expect(strengthFigure()).toMatch(/^Força\d+de 100$/)
    expect($('.detail__back').getAttribute('aria-label')).toBe('Voltar a Hoje')
    click($('.detail__back'))
    click($('#habit-b-stats'))
    expect(strengthFigure()).toBe('Força–Ainda poucos dias')
  })

  it('labels the habit settings and the search in the sidebar', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { id: 'a', name: 'Run', category: 'Fitness', createdAt: '2022-08-02T08:00:00.000Z', days: [], unit: '', target: null, log: {} },
      { id: 'b', name: 'Read', category: 'Learning', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} },
    ]))
    locale('pt-PT')
    renderApp()
    click(buttonNamed('Novo hábito'))
    expect($('label[for="add-schedule"]').textContent).toBe('Repete-se')
    expect(optionsOf($('#add-schedule'))).toEqual([
      'Todos os dias',
      'Nos dias escolhidos',
      'Um número de vezes por semana',
      'A cada poucos dias',
      'Uma quantidade semanal',
      'Mensalmente',
    ])
    expect($('label[for="add-kind"]').textContent).toBe('Registar como')
    click(buttonNamed('Cancelar'))
    expect($('#side-find').textContent).toBe('Pesquisar e ordenar')
    type($<HTMLInputElement>('#search'), 'run')
    expect($('.title-note').textContent).toBe('A mostrar «run»')
  })

  it('writes the search in the filter note with Portuguese quotes beside a category', () => {
    const base = { createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: '', target: null, log: {} }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([
      { ...base, id: 'a', name: 'Meditar', category: 'Mente' },
      { ...base, id: 'b', name: 'Correr', category: 'Corpo' },
    ]))
    locale('pt-PT')
    renderApp()
    click([...document.querySelectorAll<HTMLButtonElement>('.category-list__row')].find((row) => row.textContent?.startsWith('Mente'))!)
    type($<HTMLInputElement>('#search'), 'med')
    expect($('.title-note').textContent).toBe('A mostrar Mente e «med»')
  })

  it('switches existing validation, Undo and editor labels without losing edits or focus', () => {
    renderApp()
    openNewHabit()
    submit($<HTMLFormElement>('dialog form'))
    locale('pt-PT')
    expect($('#add-habit-error').textContent).toBe('Dê primeiro um nome ao hábito.')
    addHabit('Read')
    editHabit('Read', 'Editar hábito')
    const input = $<HTMLInputElement>('#edit-name')
    type(input, 'Unsaved original')
    input.focus()
    locale('en-GB')
    expect(input.value).toBe('Unsaved original')
    expect(document.activeElement).toBe(input)
    expect(buttonNamed('Save')).toBeTruthy()
    click(buttonNamed('Cancel'))
    deleteHabit('Read')
    locale('pt-PT')
    expect($('.toasts').textContent).toContain('«Read»')
    click(buttonNamed('Anular'))
    expect(habitNames()).toEqual(['Read'])
  })

  it('keeps numeric parsing compatible and formats logged values and calendar labels', () => {
    locale('pt-PT')
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Ler')
    pick($('#add-kind'), 'Uma quantidade')
    type($<HTMLInputElement>('#add-unit'), 'pages')
    type($<HTMLInputElement>('#add-target'), '1.5')
    submit($<HTMLFormElement>('dialog form'))
    click($('.habit .ui-checkbox__input'))
    const field = () => $<HTMLInputElement>('dialog input')
    expect(field().labels![0]!.textContent).toBe('pages hoje')
    type(field(), '1,2345')
    submit($<HTMLFormElement>('dialog form'))
    expect(document.getElementById(field().getAttribute('aria-describedby')!)!.textContent).toBe(`Use um número de 0,01 a ${new Intl.NumberFormat('pt-PT').format(999999)}.`)
    type(field(), '1,5')
    submit($<HTMLFormElement>('dialog form'))
    expect($('.habit__amount').textContent).toBe('1,5 / 1,5 pages')
    expect($('.habit .ui-checkbox__input').getAttribute('aria-label')).toBe('Registar pages em «Ler», 1,5 / 1,5 pages hoje, objetivo atingido')
    expect(readForm({ ...EMPTY_FORM, name: 'Read', numeric: true, unit: 'pages', target: '1,5' })).toMatchObject({ draft: { target: 1.5 } })
    expect(shortDate('2022-08-15')).toBe(new Intl.DateTimeFormat('pt-PT', { month: 'short', day: 'numeric' }).format(new Date('2022-08-15T12:00:00')))
    expect(describeDays([1, 3])).toBe('seg., qua.')
    expect(weekOf('2022-08-15')[0]).toBe('2022-08-15')
    locale('en-GB')
    expect($('.habit__amount').textContent).toBe('1.5 / 1.5 pages')
    expect(describeDays([1, 3])).toBe('Mon, Wed')
  })

  it('preserves small existing log values in row and week display in both locales', () => {
    const day = new Date()
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{
      id: 'small', name: 'Small existing log', category: 'General', createdAt: day.toISOString(),
      days: [], unit: 'litres', target: 1e-30, log: { [key]: 1e-30 },
    }]))
    renderApp()
    for (const language of ['en-GB', 'pt-PT'] as const) {
      locale(language)
      click(buttonNamed(language === 'pt-PT' ? 'Hoje' : 'Today'))
      const expected = new Intl.NumberFormat(language, { maximumSignificantDigits: 21, notation: 'scientific' }).format(1e-30)
      expect($('.habit__amount').textContent).toBe(`${expected} / ${expected} litres`)
      click(buttonNamed(language === 'pt-PT' ? 'Semana' : 'Week'))
      expect(document.body.textContent).toContain(expected)
    }
    locale('pt-PT')
    click(buttonNamed('Hoje'))
    click($('#habit-small-stats'))
    expect($('.detail .year-cell[title]').getAttribute('title')).not.toMatch(/^\d{4}-\d{2}-\d{2}:/)
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)[0].log[key]).toBe(1e-30)
  })

  it('names the view tabs in Portuguese', () => {
    renderApp()
    locale('pt-PT')
    expect([...document.querySelectorAll('.ui-view-tab')].map((tab) => tab.textContent)).toEqual(['Hoje', 'Semana', 'Mês', 'Ano', 'Estatísticas'])
  })

  it('rounds an average a day to one decimal for the locale', () => {
    expect([16.666, 17, 16.96, 0.04].map(formatAverage)).toEqual(['16.7', '17', '17', '0'])
    locale('pt-PT')
    expect([16.666, 17, 1234.56].map(formatAverage)).toEqual(['16,7', '17', '1234,6'])
  })

  it('keeps finite extreme values compact and nonzero', () => {
    for (const language of ['en-GB', 'pt-PT'] as const) {
      locale(language)
      for (const value of [Number.MIN_VALUE, Number.MAX_VALUE]) {
        const text = formatHabitAmount(value)
        expect(text.length).toBeLessThan(30)
        expect(text).toContain('E')
        expect(text).not.toMatch(/^0(?:E|$)/)
      }
    }
  })

  it('keeps translation interpolations consistent', () => {
    for (const [english, portuguese] of Object.entries(messages)) {
      expect(portuguese.trim()).not.toBe('')
      expect([...portuguese.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()).toEqual([...english.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort())
    }
  })

  it('rejects targets below 0.01 like logged amounts', () => {
    renderApp()
    openNewHabit()
    type($<HTMLInputElement>('#add-habit'), 'Tiny target')
    pick($('#add-kind'), 'An amount')
    type($<HTMLInputElement>('#add-unit'), 'litres')
    type($<HTMLInputElement>('#add-target'), '0.00')
    submit($<HTMLFormElement>('dialog form'))
    expect($('#add-target-error').textContent).toBe('Use a number above zero, or leave it empty.')
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('shortened amounts', () => {
  it('writes the decimal with a comma in Portuguese', () => {
    setLocale('pt-PT')
    expect(formatAmountShort(1500)).toBe('1,5k')
    expect(formatAmountShort(15000)).toBe('15k')
  })
})

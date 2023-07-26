import { describe, expect, it, vi } from 'vitest'
import type { Habit } from '../domain/habits'
import { STORAGE_KEY, TIMER_KEY } from '../data/storage'
import { $, buttonNamed, click, renderApp, setupApp, TODAY, TODAY_DATE, type, unmount } from './testing'

setupApp()

const MINUTE = 60_000
const saved = (): Habit[] => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
const later = (minutes: number, seconds = 0) => vi.setSystemTime(TODAY_DATE.getTime() + minutes * MINUTE + seconds * 1000)

function store(habits: Partial<Habit>[]) {
  const base = { category: 'Mind', createdAt: '2022-08-01T08:00:00.000Z', days: [], unit: 'min', target: 30, log: {}, showTimer: true }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(habits.map((habit, index) => ({ ...base, id: `h${index}`, name: `Habit ${index}`, ...habit }))))
}

const timerButton = (id: string) => $<HTMLButtonElement>(`#habit-${id}-timer`)
const stopButton = () => buttonNamed(/^Stop and log/)

describe('the timer', () => {
  it('is offered only on habits that show it', () => {
    store([{ name: 'Meditate' }, { name: 'Read', unit: 'pages', showTimer: undefined }])
    const page = renderApp()
    expect(page.querySelectorAll('[id$="-timer"]')).toHaveLength(1)
    expect(timerButton('h0').textContent).toBe('Start a timer for “Meditate”')
  })

  it('adds the timed minutes to today’s amount on Stop', () => {
    store([{ name: 'Meditate', log: { [TODAY]: 20 } }])
    renderApp()
    click(timerButton('h0'))
    expect($('[role="timer"]').textContent).toBe('00:00')
    // Under a minute Stop logs nothing and says why.
    expect(stopButton().getAttribute('aria-disabled')).toBe('true')
    click(stopButton())
    expect(saved()[0].log[TODAY]).toBe(20)

    later(12, 20)
    click(buttonNamed('Pause'))
    expect($('[role="timer"]').textContent).toBe('12:20')
    expect($('.timer__summary').textContent).toContain('Stopping adds 12 min, making 32 min.')
    click(stopButton())
    expect(saved()[0].log[TODAY]).toBe(32)
    expect(document.querySelector('dialog')).toBeNull()
    expect(localStorage.getItem(TIMER_KEY)).toBeNull()
    expect(document.activeElement).toBe(timerButton('h0'))
  })

  it('logs hours to 2 decimals', () => {
    store([{ name: 'Practise', unit: 'h', target: 1 }])
    renderApp()
    click(timerButton('h0'))
    later(25)
    click(buttonNamed('Pause'))
    click(stopButton())
    expect(saved()[0].log[TODAY]).toBe(0.42)
  })

  it('keeps running with the dialog closed and through a reload, with a bar on Today', () => {
    store([{ name: 'Meditate' }])
    renderApp()
    click(timerButton('h0'))
    click(buttonNamed('Close'))
    expect(document.querySelector('dialog')).toBeNull()
    expect($('.timer-bar').textContent).toContain('Meditate')

    unmount()
    later(10)
    renderApp()
    expect($('.timer-bar__clock').textContent).toBe('10:00')
    click(buttonNamed(/^Open timer/))
    expect($('[role="timer"]').textContent).toBe('10:00')
    click(stopButton())
    expect(saved()[0].log[TODAY]).toBe(10)
    expect(document.querySelector('.timer-bar')).toBeNull()
  })

  it('logs the time at the press, not at the last tick', () => {
    store([{ name: 'Meditate' }])
    renderApp()
    click(timerButton('h0'))
    later(7)
    click(stopButton())
    expect(saved()[0].log[TODAY]).toBe(7)
  })

  it('keeps the bar when filters hide every habit', () => {
    store([{ name: 'Meditate' }])
    renderApp()
    click(timerButton('h0'))
    click(buttonNamed('Close'))
    type($<HTMLInputElement>('input[type="search"]'), 'nothing matches')
    expect(document.querySelector('.habit')).toBeNull()
    expect($('.timer-bar').textContent).toContain('Meditate')
  })

  it('times one habit at a time, and Discard logs nothing', () => {
    store([{ name: 'Meditate' }, { name: 'Stretch' }])
    renderApp()
    click(timerButton('h0'))
    expect(timerButton('h1').getAttribute('aria-disabled')).toBe('true')
    click(timerButton('h1'))
    expect($('#timer-title').textContent).toBe('Meditate')
    expect(timerButton('h1').textContent).toBe('A timer is running for “Meditate”')

    later(5)
    click(buttonNamed('Discard this session'))
    expect(saved()[0].log[TODAY]).toBeUndefined()
    expect(document.querySelector('.timer-bar')).toBeNull()
    expect(timerButton('h1').getAttribute('aria-disabled')).toBe('false')
    expect(document.activeElement).toBe(timerButton('h0'))
  })
})

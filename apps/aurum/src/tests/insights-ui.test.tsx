import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fakeServer, settle } from './fakeServer'
import { $, buttonNamed, click, renderApp, setupApp, text, type, picker } from './testing'

setupApp()

async function signedIn() {
  await renderApp(fakeServer().client({ user: { id: 'ana' } }).client)
}

function quickAdd(line: string) {
  const field = $<HTMLInputElement>('#add-transaction')
  type(field, line)
  act(() => field.form!.requestSubmit())
}

/** Picks a range from the drawn select by its option's text. */
function choose(label: string) {
  click($('#insights-range'))
  click([...document.querySelectorAll<HTMLElement>('[role="option"]')].find((option) => option.textContent === label)!)
}

/** A transaction as the account holds it, 3.50 euros of food on the test day. */
const row = (n: number, description: string, changes: Record<string, unknown> = {}) => ({
  id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`,
  user_id: 'ana',
  description,
  amount: 3.5,
  type: 'expense',
  category: 'food',
  occurred_on: '2022-11-08',
  created_at: '2022-11-08T08:00:00Z',
  updated_at: '2022-11-08T08:00:00Z',
  deleted_at: null,
  ...changes,
})

/** Catches the file the page hands the browser instead of saving it. */
function spyDownload() {
  const saved: Blob[] = []
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    saved.push(blob as Blob)
    return 'blob:aurum'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  return { saved, clicked }
}

/** Clicks Export and lets its sync finish. */
const exportCsv = () => settle(() => click(buttonNamed('Export CSV')))

const spend = () => [...document.querySelectorAll('.spend__item')].map((item) => item.textContent)
const figures = () => [...document.querySelectorAll('.ui-stat-strip__figure')].map((figure) => figure.textContent)
const monthRows = () => [...document.querySelectorAll('.months tbody tr')].map((row) => row.textContent)

describe('insights', () => {
  it('has nothing to show before the first transaction', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    expect(buttonNamed('Insights').getAttribute('aria-current')).toBe('true')
    expect(text()).toContain('Not enough data yet.')
    expect(document.querySelector('#add-transaction')).toBeNull()
    click(buttonNamed('Add a transaction'))
    expect(buttonNamed('Month').getAttribute('aria-current')).toBe('true')
    expect(document.activeElement).toBe($('#add-transaction'))
  })

  it('leads to the New transaction pill where the add field is hidden', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    // jsdom applies no CSS, so stand in for the phone rule: the hidden field takes no focus.
    const focus = HTMLElement.prototype.focus
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options) {
      if (this.id !== 'add-transaction') focus.call(this, options)
    })
    click(buttonNamed('Add a transaction'))
    expect(document.activeElement).toBe($('#new-transaction-pill'))
  })

  it('counts six months in every figure, the categories and the table', async () => {
    const server = fakeServer()
    server.transactions.push(
      row(1, 'Salary', { type: 'income', category: 'salary', amount: 2100, occurred_on: '2022-11-01' }),
      row(2, 'Rent', { category: 'housing', amount: 900, occurred_on: '2022-10-01' }),
      row(3, 'Groceries', { amount: 60.25, occurred_on: '2022-11-02' }),
      row(4, 'Lunch', { amount: 39.75, occurred_on: '2022-06-01' }),
      row(5, 'Too old', { amount: 500, occurred_on: '2022-05-31' }),
    )
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Insights'))
    expect($('#insights-range').textContent).toBe('Last 6 months')
    expect(figures()).toEqual([
      'In€2,100.00last 6 months',
      'Out€1,000.00last 6 months',
      'Net+€1,100.0052% of what came in',
      'Biggest month out€900.00October',
    ])
    expect(spend()).toEqual(['housing€900.00', 'food€100.00'])
    expect([...document.querySelectorAll<HTMLElement>('.spend__fill')].map((fill) => fill.style.width)).toEqual(['100%', `${(100 / 900) * 100}%`])
    expect(monthRows()).toHaveLength(6)
    expect(monthRows()[0]).toBe('November 2022€2,100.00€60.25€2,039.75')
    expect(monthRows()[5]).toBe('June 2022€0.00€39.75−€39.75')
    expect($('.months caption').textContent).toBe('Income, expenses and net for each of the last 6 months')
  })

  it('shows an empty range with its messages, and leaves net without a share', async () => {
    const server = fakeServer()
    server.transactions.push(row(1, 'Old rent', { category: 'housing', amount: 800, occurred_on: '2021-12-01' }))
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Insights'))
    expect(text()).toContain('No expenses in the last 6 months.')
    expect(text()).toContain('Nothing recorded in the last 6 months.')
    expect(document.querySelector('.month-chart')).toBeNull()
    expect(figures()).toEqual(['In€0.00last 6 months', 'Out€0.00last 6 months', 'Net€0.00', 'Biggest month out—'])
    expect(monthRows()).toHaveLength(6)
  })
})

describe('insights over another range', () => {
  const titles = () => [...document.querySelectorAll('.insights-layout h2')].map((heading) => heading.textContent)
  /** The chart's bucket labels, once its lazy module has loaded. */
  const chartTicks = async () => {
    await act(() => vi.advanceTimersByTimeAsync(0))
    return [...document.querySelectorAll('.month-chart .recharts-cartesian-axis-tick-value')].map((tick) => tick.textContent)
  }

  it('switches every part together, naming weeks by their Monday', async () => {
    await signedIn()
    quickAdd('Rent €900 housing')
    click(buttonNamed('Insights'))
    expect(titles().slice(0, 3)).toEqual(['By category, last 6 months', 'Month by month', 'Month by month, in figures'])
    expect(await chartTicks()).toEqual(['Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov'])

    choose('Last 12 weeks')
    expect(titles().slice(0, 3)).toEqual(['By category, last 12 weeks', 'Week by week', 'Week by week, in figures'])
    expect(figures()[3]).toBe('Biggest week out€900.00Week of 7 Nov')
    expect($('.months-scroll').getAttribute('aria-label')).toBe('Weekly totals')
    expect($('.months thead th').textContent).toBe('Week')
    expect(monthRows()).toHaveLength(12)
    expect(monthRows()[0]).toBe('Week of 7 Nov 2022€0.00€900.00−€900.00')
    const weeks = await chartTicks()
    expect([weeks.length, weeks[0], weeks[11]]).toEqual([12, '22 Aug', '7 Nov'])

    choose('Last 12 months')
    expect(figures()[0]).toBe('In€0.00last 12 months')
    expect($('.months-scroll').getAttribute('aria-label')).toBe('Monthly totals')
    expect(monthRows()[11]).toBe('December 2021€0.00€0.00€0.00')

    // The range outlives a visit to another view.
    click(buttonNamed('Month'))
    click(buttonNamed('Insights'))
    expect($('#insights-range').textContent).toBe('Last 12 months')
  })

  it('brings an older transaction into the figures once the range reaches it', async () => {
    const server = fakeServer()
    server.transactions.push(row(1, 'Old rent', { category: 'housing', amount: 800, occurred_on: '2021-12-01' }))
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Insights'))
    choose('Last 12 months')
    expect(text()).not.toContain('Nothing recorded')
    expect(spend()).toEqual(['housing€800.00'])
    expect(figures()[3]).toBe('Biggest month out€800.00December 2021')
    expect(await chartTicks()).toHaveLength(12)
  })
})

describe('export', () => {
  it('cannot export before there is anything to export', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    expect(buttonNamed('Export CSV').disabled).toBe(true)
  })

  it('saves every transaction as a dated CSV file', async () => {
    await signedIn()
    quickAdd('+Salary €2100')
    quickAdd('Rent €900 housing')
    const { saved, clicked } = spyDownload()
    click(buttonNamed('Insights'))
    await exportCsv()
    expect(clicked).toHaveBeenCalledOnce()
    expect((clicked.mock.contexts[0] as HTMLAnchorElement).download).toBe('merces-2022-11-08.csv')
    // Blob.text() drops the byte order mark when it decodes, so the bytes are read.
    const bytes = new Uint8Array(await saved[0].arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(new TextDecoder().decode(bytes.slice(3)).split('\r\n')).toEqual([
      'date,type,description,category,amount',
      '2022-11-08,expense,Rent,housing,900.00',
      '2022-11-08,income,Salary,other,2100.00',
      '',
    ])
    expect($('.data__outcome').textContent).toBe('Exported 2 transactions, dated 8 Nov 2022.')
  })

  it('says the export covers the whole account, whatever the filters', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    click(buttonNamed('Insights'))
    const about = document.getElementById(buttonNamed('Export CSV').getAttribute('aria-describedby')!)!
    expect(about.textContent).toContain('Export saves every transaction on your account, from all dates and regardless of filters')
  })

  it('exports every year of the account while the list is filtered', async () => {
    const server = fakeServer()
    server.transactions.push(
      row(1, 'Salary, Nov', { type: 'income', category: 'salary', amount: 2100, occurred_on: '2022-11-01' }),
      row(2, '=HYPERLINK("x")', { occurred_on: '2021-06-15' }),
      row(3, 'Old rent', { category: 'housing', amount: 800, occurred_on: '2020-01-31' }),
      row(4, 'Gone', { deleted_at: '2022-11-07T08:00:00Z' }),
    )
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(picker('salary'))
    type($<HTMLInputElement>('#search'), 'sal')
    expect([...document.querySelectorAll('.row__description')].map((cell) => cell.textContent)).toEqual(['Salary, Nov'])
    const { saved } = spyDownload()
    click(buttonNamed('Insights'))
    await exportCsv()
    expect((await saved[0].text()).split('\r\n')).toEqual([
      'date,type,description,category,amount',
      '2022-11-01,income,"Salary, Nov",salary,2100.00',
      '2021-06-15,expense,"\'=HYPERLINK(""x"")",food,3.50',
      '2020-01-31,expense,Old rent,housing,800.00',
      '',
    ])
    expect($('.data__outcome').textContent).toBe('Exported 3 transactions, dated 31 Jan 2020 to 1 Nov 2022.')
  })

  it('counts only what matches, keeping every badge', async () => {
    const server = fakeServer()
    server.transactions.push(
      row(1, 'Salary', { type: 'income', category: 'salary', amount: 2100, occurred_on: '2022-11-01' }),
      row(2, 'Coffee', { occurred_on: '2022-11-02' }),
      row(3, 'Old rent', { category: 'housing', amount: 800, occurred_on: '2022-10-31' }),
      row(4, 'Long ago', { occurred_on: '2020-01-01' }),
    )
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Insights'))
    const badgeText = () => $('.badge-shelf ul').textContent
    const badges = badgeText()
    click(picker('food'))
    expect(figures().slice(0, 3)).toEqual(['In€0.00last 6 months', 'Out€3.50last 6 months', 'Net−€3.50'])
    // The note counts the range, not the whole account.
    expect($('.title-note').textContent).toBe('1 of 3 shown · €3.50 out')
    expect($('.months tbody tr').textContent).toBe('November 2022€0.00€3.50−€3.50')
    expect(spend()).toEqual(['food€3.50'])
    expect(badgeText()).toBe(badges)
    click(picker('food'))
    type($<HTMLInputElement>('#search'), 'holiday')
    expect(text()).toContain('No transaction fits these filters.')
    expect(text()).toContain('Nothing matches in this period.')
    click(buttonNamed('Clear filters'))
    expect(figures()[2]).toBe('Net+€1,296.50' + '62% of what came in')
    expect(document.activeElement).toBe($('#insights-range'))
  })

  it('does not blame the filters for an empty range', async () => {
    const server = fakeServer()
    server.transactions.push(row(1, 'Old rent', { category: 'housing', amount: 800, occurred_on: '2021-12-01' }))
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    click(buttonNamed('Insights'))
    type($<HTMLInputElement>('#search'), 'holiday')
    expect(text()).toContain('No expenses in the last 6 months.')
    expect(text()).toContain('Nothing recorded in the last 6 months.')
    expect(text()).not.toContain('Nothing matches')
  })

  it('shows a few badges on phones until See all', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    await settle()
    click(buttonNamed('Insights'))
    const toggle = buttonNamed('See all')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelectorAll('.badges--short .badge--extra')).toHaveLength(4)
    // The earned one is among the four.
    expect($('.badges--short .badge:not(.badge--locked)').classList).not.toContain('badge--extra')
    click(toggle)
    expect(toggle.textContent).toBe('Show fewer')
    expect(document.querySelector('.badges--short')).toBeNull()
  })

  it('saves no file when the account cannot be reached', async () => {
    const server = fakeServer()
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    quickAdd('Coffee €3.50')
    await settle()
    server.fail(true)
    const { clicked } = spyDownload()
    click(buttonNamed('Insights'))
    await exportCsv()
    expect(clicked).not.toHaveBeenCalled()
    expect($('.data__outcome').textContent).toBe(
      'Couldn’t reach your account, so no file was saved: it might have missed transactions. Try again later.',
    )
    expect($('.data__outcome').classList).toContain('notice--error')
    expect(buttonNamed('Export CSV').disabled).toBe(false)
  })

  it('keeps the focus on Export while it syncs, and saves one file however often it is pressed', async () => {
    const server = fakeServer()
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    quickAdd('Coffee €3.50')
    await settle()
    server.slow(1000)
    const { clicked } = spyDownload()
    click(buttonNamed('Insights'))
    const button = buttonNamed('Export CSV')
    button.focus()
    click(button)
    expect(button.textContent).toBe('Exporting…')
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(button)
    click(button)
    await settle()
    expect(clicked).toHaveBeenCalledOnce()
    expect(button.getAttribute('aria-disabled')).toBe('false')
    expect(document.activeElement).toBe(button)
  })

  it('saves no file when the account turns out to be empty', async () => {
    const server = fakeServer()
    await renderApp(server.client({ user: { id: 'ana' } }).client)
    quickAdd('Coffee €3.50')
    await settle()
    // Deleted on another device since this one synced.
    server.transactions[0].deleted_at = server.transactions[0].updated_at = '2022-11-08T10:00:00.000Z'
    const { clicked } = spyDownload()
    click(buttonNamed('Insights'))
    await exportCsv()
    expect(clicked).not.toHaveBeenCalled()
    expect($('.data__outcome').textContent).toBe('Your account has no transactions to export.')
  })

  it('says so when the browser cannot make the file', async () => {
    await signedIn()
    quickAdd('Coffee €3.50')
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('quota')
    })
    click(buttonNamed('Insights'))
    await exportCsv()
    expect($('.data__outcome').textContent).toBe('Couldn’t save the file. Try again.')
  })
})

describe('import', () => {
  async function pick(content: string, size?: number) {
    const input = $<HTMLInputElement>('#import-file')
    const file = new File([content], 'bank.csv', { type: 'text/csv' })
    if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }

  it('adds the rows of a file, even on an empty account, and lists the skipped ones', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    await pick(
      'date,type,description,category,amount\n2022-11-02,income,Salary,salary,2100\n2022-11-03,expense,Rent,housing,900\n2022-11-04,expense,Gift,,abc\n',
    )
    expect($('.data__outcome').textContent).toBe(
      'Imported 2 transactions. Skipped 1 row:Row 4: the amount is not one above zero, like 3.50.',
    )
    click(buttonNamed('Month'))
    expect($('.ui-overview__value').textContent).toBe('€1,200.00')
    click(buttonNamed('Insights'))
    expect($<HTMLInputElement>('#import-file').disabled).toBe(false)
  })

  it('says why a file is refused and adds nothing', async () => {
    await signedIn()
    click(buttonNamed('Insights'))
    await pick('when,what\n2022-11-03,coffee\n')
    expect($('.data__outcome').textContent).toBe('The file needs the columns date, type, description, category and amount.')
    await pick('date,type,description,category,amount\n', 2_000_000)
    expect($('.data__outcome').textContent).toBe('The file is over 1 MB. Split it and import each part.')
    click(buttonNamed('Month'))
    expect($('.ui-overview__value').textContent).toBe('€0.00')
  })
})

import type { ComponentType } from 'react'
import { BoxDrawing, formatNumber } from '@essentia/ui'
import { t } from './locale'

// A small, made-up glimpse of what each app holds, drawn on its hub card: the
// template is printed, what a person fills in is written in pen.
// Decorative: the card's link carries the app's name.

const cents = { minimumFractionDigits: 2, maximumFractionDigits: 2 }

function Note() {
  return (
    <div className="hub-sample hub-sample--note">
      <p className="hub-sample__hand">{t('Sunday 13 Dec')}</p>
      <p className="hub-sample__title">{t('Meeting notes')}</p>
      <p className="hub-sample__ruled">{t('Ship the small thing first, then ask what is missing.')}</p>
      <p className="hub-sample__ruled hub-sample__more">{t('Draft the outline tonight.')}</p>
      <p className="hub-sample__hand hub-sample__words">{t('42 words')}</p>
    </div>
  )
}

const tasks: [string, boolean][] = [
  ['Send invoice', true],
  ['Book dentist', true],
  ['Review draft', false],
  ['Water plants', false],
]
const doneCount = tasks.filter(([, done]) => done).length

function Tasks() {
  return (
    <div className="hub-sample hub-sample--tasks">
      <p><span className="hub-sample__hand hub-sample__figure">{doneCount}/{tasks.length}</span> {t('done today')}</p>
      <ul>
        {tasks.map(([task, done]) => (
          <li key={task}>
            <BoxDrawing mark={done ? 'tick' : undefined} name={task} />
            {/* Struck inline inside its own cell, so a wrapped name is crossed out line after line. */}
            <span><span className={done ? 'hub-sample__struck' : undefined}>{t(task)}</span></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// The last seven days, ticked or not, and the streak they end in; Walk's began weeks before.
const habits: [name: string, week: string, streak: number][] = [
  ['Read', '-xxxxxx', 6],
  ['Stretch', '-x-xxxx', 4],
  ['Walk', 'xxxxxxx', 30],
]

function Habits() {
  return (
    <ul className="hub-sample hub-sample--habits">
      {habits.map(([habit, week, streak]) => (
        <li key={habit}>
          <span>{t(habit)}</span>
          <span className="hub-sample__hand hub-sample__streak">
            {t('{count} d', { count: streak })}
            {streak === 30 && <Ring />}
          </span>
          <span className="hub-sample__week">
            {[...week].map((day, index) => <BoxDrawing key={index} mark={day === 'x' ? 'tick' : 'cross'} name={`${habit}${index}`} />)}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** A milestone, circled by hand as in Virtus. */
function Ring() {
  return (
    <svg className="hub-sample__ring" viewBox="0 0 52 34" preserveAspectRatio="none" fill="none">
      <path d="M30 3.6C44 3.2 50 9.6 48.6 18C47 27 36 31 24 30.4C11 29.8 2.6 24 3.4 15.4C4.2 7.4 16 2.6 35 5.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

const entries: [string, number][] = [
  ['Salary', 1850],
  ['Rent', -620],
  ['Groceries', -84.3],
  ['Coffee', -3.2],
]
const left = entries.reduce((sum, [, amount]) => sum + amount, 0)

// As in Merces, money in has a plus and money out no sign.
function Receipt() {
  return (
    <dl className="hub-sample hub-sample--receipt">
      {entries.map(([label, amount]) => (
        <div key={label}>
          <dt>{t(label)}</dt>
          <dd className={amount > 0 ? 'hub-sample__hand' : 'hub-sample__hand hub-sample__hand--out'}>
            {formatNumber(amount, { ...cents, signDisplay: amount > 0 ? 'always' : 'never' })}
          </dd>
        </div>
      ))}
      <div className="hub-sample__total">
        <dt>{t('Left')}</dt>
        <dd className="hub-sample__hand hub-sample__figure">{formatNumber(left, cents)}</dd>
      </div>
    </dl>
  )
}

const samples: Record<string, ComponentType> = { Folio: Note, Acta: Tasks, Virtus: Habits, Merces: Receipt }

export function AppSample({ name }: { name: string }) {
  const Sample = samples[name]
  return Sample ? <div className="hub-card__sample" aria-hidden="true"><Sample /></div> : null
}

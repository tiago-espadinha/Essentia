import type { ReactNode } from 'react'

interface SectionProps {
  id: string
  title: string
  caption?: string
  className?: string
  children: ReactNode
}

/** One titled block of Insights, with its rule and an optional line under it. */
export function Section({ id, title, caption, className = '', children }: SectionProps) {
  return (
    <section className={`insight ${className}`.trim()} aria-labelledby={id}>
      <div className="section-row">
        <h2 id={id} className="label">{title}</h2>
        <span className="section-row__rule" />
      </div>
      {caption && <p className="insight__caption">{caption}</p>}
      {children}
    </section>
  )
}

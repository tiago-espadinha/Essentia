// A budget is named by its category, which can hold spaces; ids cannot.
export const limitId = (category: string) => `limit-${encodeURIComponent(category)}`
export const budgetButtonId = (category: string) => `budget-${encodeURIComponent(category)}`

/** Puts focus on a category's limit: the field from 768 px, the row's button below, where the field is not shown. */
export function focusBudget(category: string): boolean {
  const field = document.getElementById(limitId(category))
  field?.focus()
  if (field && document.activeElement === field) return true
  const button = document.getElementById(budgetButtonId(category))
  button?.focus()
  return button !== null
}

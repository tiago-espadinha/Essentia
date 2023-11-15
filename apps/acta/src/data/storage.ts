import { DEFAULT_CATEGORY, isIsoDay, isPriority, withCompletedOn, withSteps, withTime, withTone, type Task } from '../domain/tasks'

export const STORAGE_KEY = 'essentia-acta-tasks'

function isTask(value: unknown): value is Omit<Task, 'priority' | 'steps' | 'time' | 'tone' | 'completedOn'> & {
  priority?: unknown; steps?: unknown; time?: unknown; tone?: unknown; completedOn?: unknown
} {
  if (typeof value !== 'object' || value === null) return false
  const task = value as Record<string, unknown>
  return (
    typeof task.id === 'string' &&
    typeof task.text === 'string' &&
    task.text.trim() !== '' &&
    typeof task.completed === 'boolean' &&
    typeof task.category === 'string' &&
    typeof task.due === 'string' &&
    (task.due === '' || isIsoDay(task.due))
  )
}

/** Reads the saved list; anything unreadable, malformed or repeated is skipped, not trusted. */
export function loadTasks(): Task[] {
  let saved: unknown
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(saved)) return []

  const seen = new Set<string>()
  // Tasks saved before priorities existed, or with a level this version doesn't know, load as none;
  // tasks saved before steps existed load without any, and steps that can't be trusted are dropped;
  // a time that isn't 'HH:MM', or has no due day, is dropped the same way, and so is a colour
  // that isn't 1 to 6 or sits on General, and a completion day that isn't one, or is on an open task.
  return saved.filter(isTask).flatMap(({ id, text, completed, category, due, priority, steps, time, tone, completedOn }) => {
    if (seen.has(id)) return []
    seen.add(id)
    const level = isPriority(priority) ? priority : 'none'
    const task = withSteps({ id, text, completed, category: category.trim() || DEFAULT_CATEGORY, due, priority: level }, steps)
    return [withCompletedOn(withTone(withTime(task, time), tone), completedOn)]
  })
}

/** Returns false when the browser refuses to store the list (private mode, quota). */
export function saveTasks(tasks: Task[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks))
    return true
  } catch {
    return false
  }
}

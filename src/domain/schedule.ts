import { toDay } from './dates'
import type { Task } from './types'

type Node = Pick<Task, 'id' | 'startDate' | 'dueDate' | 'dependsOn'>

/** True when making `taskId` wait for `dependsOnId` would close a loop. */
export function createsCycle(tasks: Pick<Task, 'id' | 'dependsOn'>[], taskId: string, dependsOnId: string) {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const pending = [dependsOnId]
  const seen = new Set<string>()
  while (pending.length) {
    const id = pending.pop()!
    if (id === taskId) return true
    if (seen.has(id)) continue
    seen.add(id)
    pending.push(...(byId.get(id)?.dependsOn ?? []))
  }
  return false
}

/**
 * Days each task can slip before it moves the end of the project (total float).
 * Tasks keep their planned dates; a task with no float is critical.
 */
export function totalFloat(tasks: Node[]): Map<string, number> {
  const successors = new Map<string, Node[]>(tasks.map((t) => [t.id, []]))
  for (const task of tasks) for (const id of task.dependsOn) successors.get(id)?.push(task)

  const end = Math.max(...tasks.map((t) => toDay(t.dueDate)))
  const latestEnd = new Map<string, number>()
  const resolve = (task: Node): number => {
    const known = latestEnd.get(task.id)
    if (known !== undefined) return known
    const limits = successors.get(task.id)!.map((next) => {
      const length = toDay(next.dueDate) - toDay(next.startDate)
      return resolve(next) - length - 1
    })
    const value = Math.min(end, ...limits)
    latestEnd.set(task.id, value)
    return value
  }
  return new Map(tasks.map((t) => [t.id, resolve(t) - toDay(t.dueDate)]))
}

/** Tasks that start before something they wait for has finished. */
export function dateConflicts(tasks: Node[]) {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  return tasks.filter((t) => t.dependsOn.some((id) => (byId.get(id)?.dueDate ?? '') >= t.startDate)).map((t) => t.id)
}

import { toDay } from './dates'
import type { Expense, Task } from './types'

export type Health = 'noData' | 'onTrack' | 'atRisk' | 'critical'

export interface EarnedValue {
  /** Budget at completion: the approved budget. */
  bac: number
  planned: number
  earned: number
  spent: number
  /** Cost performance: below 1 the work costs more than planned. Null until something is spent. */
  cpi: number | null
  /** Schedule performance: below 1 there is less work done than planned. Null before the plan starts. */
  spi: number | null
  estimateAtCompletion: number
  progress: number
  health: Health
}

type CostedTask = Pick<Task, 'startDate' | 'dueDate' | 'plannedCost' | 'progress'>

/** Share of a task that should be finished at the end of the given day, assuming steady work. */
export function plannedShare(task: Pick<Task, 'startDate' | 'dueDate'>, date: string) {
  const start = toDay(task.startDate)
  const length = toDay(task.dueDate) - start + 1
  return Math.min(1, Math.max(0, (toDay(date) - start + 1) / length))
}

export function earnedValue(
  budget: number,
  tasks: CostedTask[],
  expenses: Pick<Expense, 'amount' | 'spentOn'>[],
  date: string,
): EarnedValue {
  const total = tasks.reduce((sum, t) => sum + t.plannedCost, 0)
  const planned = tasks.reduce((sum, t) => sum + t.plannedCost * plannedShare(t, date), 0)
  const earned = tasks.reduce((sum, t) => sum + (t.plannedCost * t.progress) / 100, 0)
  const spent = expenses.filter((e) => e.spentOn <= date).reduce((sum, e) => sum + e.amount, 0)

  const cpi = spent > 0 && total > 0 ? earned / spent : null
  const spi = planned > 0 ? earned / planned : null
  const estimateAtCompletion = cpi ? spent + (budget - earned) / cpi : Math.max(budget, spent)

  return {
    bac: budget,
    planned,
    earned,
    spent,
    cpi,
    spi,
    estimateAtCompletion,
    progress: total > 0 ? earned / total : 0,
    health: healthOf(cpi, spi),
  }
}

export function healthOf(cpi: number | null, spi: number | null): Health {
  const known = [cpi, spi].filter((value) => value !== null)
  if (!known.length) return 'noData'
  const worst = Math.min(...known)
  if (worst < 0.85) return 'critical'
  return worst < 0.95 ? 'atRisk' : 'onTrack'
}

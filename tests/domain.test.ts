import { describe, expect, it } from 'vitest'
import { isDate } from '../src/domain/dates'
import { earnedValue, plannedShare } from '../src/domain/earned-value'
import { createsCycle, dateConflicts, totalFloat } from '../src/domain/schedule'

const task = (id: string, startDate: string, dueDate: string, dependsOn: string[] = []) => ({ id, startDate, dueDate, dependsOn })

describe('valor ganado', () => {
  const tasks = [
    { startDate: '2026-03-01', dueDate: '2026-03-10', plannedCost: 1000, progress: 100 },
    { startDate: '2026-03-11', dueDate: '2026-03-20', plannedCost: 1000, progress: 20 },
  ]

  it('calcula los índices de un caso resuelto a mano', () => {
    const result = earnedValue(2000, tasks, [{ amount: 1500, spentOn: '2026-03-12' }], '2026-03-15')
    expect(result.planned).toBe(1500)
    expect(result.earned).toBe(1200)
    expect(result.cpi).toBeCloseTo(0.8)
    expect(result.spi).toBeCloseTo(0.8)
    expect(result.estimateAtCompletion).toBeCloseTo(2500)
    expect(result.health).toBe('critical')
  })

  it('no cuenta los gastos futuros', () => {
    expect(earnedValue(2000, tasks, [{ amount: 500, spentOn: '2026-04-01' }], '2026-03-15').spent).toBe(0)
  })

  it('no da por sano un proyecto sin datos', () => {
    expect(earnedValue(2000, [], [], '2026-03-15').health).toBe('noData')
  })

  it('una tarea de un día está completa al terminar ese día', () => {
    const oneDay = { startDate: '2026-03-01', dueDate: '2026-03-01' }
    expect(plannedShare(oneDay, '2026-02-28')).toBe(0)
    expect(plannedShare(oneDay, '2026-03-01')).toBe(1)
  })
})

describe('cronograma', () => {
  const plan = [
    task('a', '2026-01-01', '2026-01-05'),
    task('b', '2026-01-06', '2026-01-10', ['a']),
    task('c', '2026-01-06', '2026-01-07', ['a']),
    task('d', '2026-01-11', '2026-01-12', ['b', 'c']),
  ]

  it('encuentra la ruta crítica y los días de holgura', () => {
    expect(Object.fromEntries(totalFloat(plan))).toEqual({ a: 0, b: 0, c: 3, d: 0 })
  })

  it('detecta un ciclo aunque pase por varias tareas', () => {
    expect(createsCycle(plan, 'a', 'd')).toBe(true)
    expect(createsCycle(plan, 'd', 'a')).toBe(false)
  })

  it('avisa cuando una tarea empieza antes de tiempo', () => {
    expect(dateConflicts([task('a', '2026-01-01', '2026-01-05'), task('b', '2026-01-05', '2026-01-08', ['a'])])).toEqual(['b'])
  })
})

it('rechaza fechas que no existen', () => {
  expect(isDate('2026-02-30')).toBe(false)
  expect(isDate('2028-02-29')).toBe(true)
})

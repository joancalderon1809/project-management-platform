import type { Health } from '../domain/earned-value'
import type { ExpenseCategory, Priority, ProjectStatus, Role, TaskStatus } from '../domain/types'

const money0 = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 })
const money2 = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const day = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const dayYear = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const moment = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export const soles = (value: number) => `S/ ${money0.format(value)}`
export const solesExact = (value: number) => `S/ ${money2.format(value)}`
export const difference = (value: number) => (Math.round(value) === 0 ? 'S/ 0' : `${value > 0 ? '+' : '−'}S/ ${money0.format(Math.abs(value))}`)
export const percent = (value: number) => `${Math.round(value * 100)}%`
export const index = (value: number | null) => (value === null ? '–' : value.toFixed(2))
export const shortDate = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`))
export const longDate = (iso: string) => dayYear.format(new Date(`${iso}T00:00:00Z`))
export const dateTime = (iso: string) => moment.format(new Date(iso))

export const HEALTH: Record<Health, string> = { onTrack: 'En plan', atRisk: 'En alerta', critical: 'Crítico', noData: 'Sin datos' }
export const STATUS: Record<TaskStatus, string> = { todo: 'Por hacer', doing: 'En curso', review: 'En revisión', done: 'Terminado' }
export const PRIORITY: Record<Priority, string> = { low: 'Baja', medium: 'Media', high: 'Alta' }
export const PROJECT_STATUS: Record<ProjectStatus, string> = { active: 'Activo', paused: 'En pausa', closed: 'Cerrado' }
export const ROLE: Record<Role, string> = { admin: 'Administrador', manager: 'Jefe de proyecto', member: 'Integrante', viewer: 'Solo lectura' }
export const CATEGORY: Record<ExpenseCategory, string> = { people: 'Equipo', software: 'Software', hardware: 'Equipos', services: 'Servicios', other: 'Otros' }
export const ACTION: Record<string, string> = {
  'project.created': 'creó el proyecto', 'project.updated': 'actualizó el proyecto', 'project.deleted': 'eliminó el proyecto',
  'task.created': 'creó', 'task.updated': 'editó', 'task.deleted': 'eliminó', 'task.commented': 'comentó en',
  'task.todo': 'devolvió a Por hacer', 'task.doing': 'puso en curso', 'task.review': 'envió a revisión', 'task.done': 'terminó',
  'expense.created': 'registró el gasto', 'expense.deleted': 'eliminó el gasto',
  'risk.created': 'anotó el riesgo', 'risk.updated': 'editó el riesgo', 'risk.closed': 'cerró el riesgo',
  'member.invited': 'invitó a', 'member.role': 'cambió el rol de', 'member.removed': 'quitó del equipo a',
}

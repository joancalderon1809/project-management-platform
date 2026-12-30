import { z } from 'zod'
import { isDate } from '../domain/dates'
import { EXPENSE_CATEGORIES, PRIORITIES, PROJECT_STATUSES, ROLES, TASK_STATUSES } from '../domain/types'

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Escribe ${label}.`).max(max, `${label[0].toUpperCase()}${label.slice(1)}: máximo ${max} caracteres.`)
const date = z.string().refine(isDate, 'Escribe una fecha válida.')
const money = z.number('Escribe un monto.').min(0, 'El monto no puede ser negativo.').max(9_999_999_999, 'El monto es demasiado grande.')
const person = z.uuid().nullable()
const scale = z.number().int().min(1).max(5)

export const email = z.string().trim().toLowerCase().pipe(z.email('Escribe un correo válido.')).pipe(z.string().max(200))
export const role = z.enum(ROLES)

const password = z.string().min(10, 'La contraseña necesita al menos 10 caracteres.').max(200, 'La contraseña es demasiado larga.')
export const register = z.object({ name: text('tu nombre', 80), email, password, organization: text('el nombre del equipo', 80) })
export const login = z.object({ email, password: z.string().max(200) })
export const invite = z.object({ email, role })
export const acceptInvite = z.object({ token: z.string().max(100), name: text('tu nombre', 80), password })

const projectFields = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,7}$/, 'El código lleva de 2 a 8 letras o números, sin espacios.'),
  name: text('el nombre', 120),
  description: z.string().trim().max(2000),
  status: z.enum(PROJECT_STATUSES),
  managerId: person,
  startDate: date,
  endDate: date,
  budget: money,
})
export const createProject = projectFields.partial({ description: true, status: true, managerId: true })
export const updateProject = projectFields.partial()

const taskFields = z.object({
  title: text('el título', 160),
  description: z.string().trim().max(8000),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(PRIORITIES),
  assigneeId: person,
  startDate: date,
  dueDate: date,
  plannedCost: money,
  progress: z.number().int().min(0).max(100),
  position: z.number(),
})
export const createTask = taskFields.partial().required({ title: true, startDate: true, dueDate: true })
export const updateTask = taskFields.partial().extend({ version: z.number().int() })
export const dependency = z.object({ dependsOnId: z.uuid() })
export const comment = z.object({ body: text('un comentario', 4000) })

export const expense = z.object({
  description: text('una descripción', 160),
  category: z.enum(EXPENSE_CATEGORIES),
  amount: money.refine((value) => value > 0, 'El monto debe ser mayor que cero.'),
  spentOn: date,
})

const riskFields = z.object({
  title: text('el riesgo', 160),
  probability: scale,
  impact: scale,
  response: z.string().trim().max(2000),
  ownerId: person,
  status: z.enum(['open', 'closed']),
})
export const createRisk = riskFields.partial({ response: true, ownerId: true, status: true })
export const updateRisk = riskFields.partial()

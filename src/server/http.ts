import type { Context } from 'hono'
import { z } from 'zod'
import { can, type Action } from '../domain/permissions'
import type { Role } from '../domain/types'
import type { Db, Queryable } from './db'

export interface Options {
  passwordIterations?: number
}

export interface Session {
  userId: string
  name: string
  email: string
  orgId: string
  role: Role
}

export type Env = { Variables: { db: Db; options: Options; session: Session } }
export type Ctx = Context<Env, any>

/** An expected failure, with a message the user can act on. */
export class AppError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 429,
    message: string,
  ) {
    super(message)
  }
}

export async function body<T extends z.ZodType>(c: Ctx, schema: T): Promise<z.infer<T>> {
  const data = await c.req.json().catch(() => {
    throw new AppError(400, 'El contenido enviado no es JSON válido.')
  })
  const result = schema.safeParse(data)
  if (result.success) return result.data
  const issue = result.error.issues[0]
  throw new AppError(400, issue.message.startsWith('Invalid') ? `Revisa el campo ${issue.path.join('.')}.` : issue.message)
}

export function authorize(c: Ctx, action: Action) {
  const session = c.get('session')
  if (!can(session.role, action)) throw new AppError(403, 'Tu rol no permite hacer esto.')
  return session
}

const uuid = z.uuid()
export function idParam(c: Ctx, name = 'id') {
  const value = c.req.param(name)
  if (!uuid.safeParse(value).success) throw new AppError(404, 'No se encontró.')
  return value as string
}

/** Every project lookup goes through here, so no one reaches another organization's data. */
export async function findProject(db: Queryable, session: Session, id: string) {
  const [project] = await db.query(
    `select id, code, name, description, status, manager_id as "managerId", start_date::text as "startDate",
            end_date::text as "endDate", budget::float8 as budget
       from projects where id = $1 and org_id = $2`,
    [id, session.orgId],
  )
  if (!project) throw new AppError(404, 'No se encontró el proyecto.')
  return project
}

export async function requireMember(db: Queryable, session: Session, userId: string | null | undefined) {
  if (!userId) return
  const [member] = await db.query('select 1 from memberships where org_id = $1 and user_id = $2', [session.orgId, userId])
  if (!member) throw new AppError(400, 'Esa persona no pertenece al equipo.')
}

export async function log(db: Queryable, session: Session, projectId: string | null, action: string, detail = '') {
  await db.query('insert into activity (org_id, project_id, user_id, action, detail) values ($1, $2, $3, $4, $5)', [
    session.orgId,
    projectId,
    session.userId,
    action,
    detail,
  ])
}

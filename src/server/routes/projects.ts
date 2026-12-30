import { Hono } from 'hono'
import { today } from '../../domain/dates'
import { earnedValue } from '../../domain/earned-value'
import { dateConflicts, totalFloat } from '../../domain/schedule'
import type { Expense, Risk, Task } from '../../domain/types'
import type { Queryable } from '../db'
import { AppError, authorize, body, findProject, idParam, log, requireMember, type Env } from '../http'
import * as schema from '../schemas'

export const TASK_COLUMNS = `t.id, t.project_id as "projectId", t.number, t.title, t.description, t.status, t.priority,
  t.assignee_id as "assigneeId", t.start_date::text as "startDate", t.due_date::text as "dueDate",
  t.planned_cost::float8 as "plannedCost", t.progress, t.position, t.version,
  array(select depends_on_id::text from task_dependencies d where d.task_id = t.id) as "dependsOn",
  (select count(*)::int from comments c where c.task_id = t.id) as "commentCount"`

const EXPENSE_COLUMNS = `id, project_id as "projectId", description, category, amount::float8 as amount, spent_on::text as "spentOn"`
const RISK_COLUMNS = `id, project_id as "projectId", title, probability, impact, response, owner_id as "ownerId", status`

const listTasks = (db: Queryable, projectIds: string[]) =>
  db.query<Task & { projectId: string }>(`select ${TASK_COLUMNS} from tasks t where t.project_id = any($1) order by t.position, t.number`, [projectIds])
const listExpenses = (db: Queryable, projectIds: string[]) =>
  db.query<Expense & { projectId: string }>(`select ${EXPENSE_COLUMNS} from expenses where project_id = any($1) order by spent_on desc, id`, [projectIds])
const listRisks = (db: Queryable, projectIds: string[]) =>
  db.query<Risk & { projectId: string }>(
    `select ${RISK_COLUMNS} from risks where project_id = any($1) order by status = 'closed', probability * impact desc, title`,
    [projectIds],
  )

export const projects = new Hono<Env>()
  .get('/', async (c) => {
    const db = c.get('db')
    const rows = await db.query(
      `select id, code, name, status, manager_id as "managerId", start_date::text as "startDate", end_date::text as "endDate",
              budget::float8 as budget
         from projects where org_id = $1 order by status = 'closed', end_date, code`,
      [c.get('session').orgId],
    )
    const ids = rows.map((p) => p.id)
    const [tasks, expenses, risks] = await Promise.all([listTasks(db, ids), listExpenses(db, ids), listRisks(db, ids)])
    const date = today()
    return c.json(
      rows.map((project) => {
        const own = tasks.filter((t) => t.projectId === project.id)
        return {
          ...project,
          metrics: earnedValue(project.budget, own, expenses.filter((e) => e.projectId === project.id), date),
          openTasks: own.filter((t) => t.status !== 'done').length,
          overdueTasks: own.filter((t) => t.status !== 'done' && t.dueDate < date).length,
          highRisks: risks.filter((r) => r.projectId === project.id && r.status === 'open' && r.probability * r.impact >= 15).length,
        }
      }),
    )
  })
  .post('/', async (c) => {
    const session = authorize(c, 'manageProjects')
    const input = await body(c, schema.createProject)
    if (input.endDate < input.startDate) throw new AppError(400, 'La fecha de fin no puede ser anterior al inicio.')
    const id = await c.get('db').transaction(async (tx) => {
      await requireMember(tx, session, input.managerId)
      const [project] = await tx.query(
        `insert into projects (org_id, code, name, description, status, manager_id, start_date, end_date, budget)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (org_id, code) do nothing returning id`,
        [session.orgId, input.code, input.name, input.description ?? '', input.status ?? 'active', input.managerId ?? session.userId, input.startDate, input.endDate, input.budget],
      )
      if (!project) throw new AppError(409, 'Ya hay un proyecto con ese código.')
      await log(tx, session, project.id, 'project.created', input.name)
      return project.id
    })
    return c.json({ id }, 201)
  })
  .get('/:id', async (c) => {
    const db = c.get('db')
    const project = await findProject(db, c.get('session'), idParam(c))
    const [tasks, expenses, risks, activity] = await Promise.all([
      listTasks(db, [project.id]),
      listExpenses(db, [project.id]),
      listRisks(db, [project.id]),
      db.query(
        `select a.id::int, u.name as "userName", a.action, a.detail, a.created_at as "createdAt"
           from activity a left join users u on u.id = a.user_id where a.project_id = $1 order by a.id desc limit 60`,
        [project.id],
      ),
    ])
    const float = totalFloat(tasks)
    const conflicts = new Set(dateConflicts(tasks))
    return c.json({
      project,
      metrics: earnedValue(project.budget, tasks, expenses, today()),
      tasks: tasks.map((t) => ({ ...t, float: float.get(t.id), dateConflict: conflicts.has(t.id) })),
      expenses,
      risks,
      activity,
    })
  })
  .patch('/:id', async (c) => {
    const session = authorize(c, 'manageProjects')
    const input = await body(c, schema.updateProject)
    await c.get('db').transaction(async (tx) => {
      const next = { ...(await findProject(tx, session, idParam(c))), ...input } as any
      if (next.endDate < next.startDate) throw new AppError(400, 'La fecha de fin no puede ser anterior al inicio.')
      await requireMember(tx, session, input.managerId)
      const [taken] = await tx.query('select 1 from projects where org_id = $1 and code = $2 and id <> $3', [session.orgId, next.code, next.id])
      if (taken) throw new AppError(409, 'Ya hay un proyecto con ese código.')
      await tx.query(
        `update projects set code = $2, name = $3, description = $4, status = $5, manager_id = $6, start_date = $7, end_date = $8, budget = $9 where id = $1`,
        [next.id, next.code, next.name, next.description, next.status, next.managerId, next.startDate, next.endDate, next.budget],
      )
      await log(tx, session, next.id, 'project.updated', next.name)
    })
    return c.body(null, 204)
  })
  .delete('/:id', async (c) => {
    const session = authorize(c, 'manageProjects')
    await c.get('db').transaction(async (tx) => {
      const project = await findProject(tx, session, idParam(c))
      await tx.query('delete from projects where id = $1', [project.id])
      await log(tx, session, null, 'project.deleted', `${project.code} ${project.name}`)
    })
    return c.body(null, 204)
  })
  .post('/:id/expenses', async (c) => {
    const session = authorize(c, 'manageProjects')
    const input = await body(c, schema.expense)
    const expense = await c.get('db').transaction(async (tx) => {
      const project = await findProject(tx, session, idParam(c))
      const [row] = await tx.query(
        `insert into expenses (project_id, description, category, amount, spent_on, created_by) values ($1, $2, $3, $4, $5, $6) returning ${EXPENSE_COLUMNS}`,
        [project.id, input.description, input.category, input.amount, input.spentOn, session.userId],
      )
      await log(tx, session, project.id, 'expense.created', `${input.description}: S/ ${input.amount.toFixed(2)}`)
      return row
    })
    return c.json(expense, 201)
  })
  .delete('/:id/expenses/:expenseId', async (c) => {
    const session = authorize(c, 'manageProjects')
    await c.get('db').transaction(async (tx) => {
      const project = await findProject(tx, session, idParam(c))
      const [row] = await tx.query('delete from expenses where id = $1 and project_id = $2 returning description', [idParam(c, 'expenseId'), project.id])
      if (!row) throw new AppError(404, 'No se encontró el gasto.')
      await log(tx, session, project.id, 'expense.deleted', row.description)
    })
    return c.body(null, 204)
  })
  .post('/:id/risks', async (c) => {
    const session = authorize(c, 'manageProjects')
    const input = await body(c, schema.createRisk)
    const risk = await c.get('db').transaction(async (tx) => {
      const project = await findProject(tx, session, idParam(c))
      await requireMember(tx, session, input.ownerId)
      const [row] = await tx.query(
        `insert into risks (project_id, title, probability, impact, response, owner_id, status) values ($1, $2, $3, $4, $5, $6, $7) returning ${RISK_COLUMNS}`,
        [project.id, input.title, input.probability, input.impact, input.response ?? '', input.ownerId ?? null, input.status ?? 'open'],
      )
      await log(tx, session, project.id, 'risk.created', input.title)
      return row
    })
    return c.json(risk, 201)
  })
  .patch('/:id/risks/:riskId', async (c) => {
    const session = authorize(c, 'manageProjects')
    const input = await body(c, schema.updateRisk)
    await c.get('db').transaction(async (tx) => {
      const project = await findProject(tx, session, idParam(c))
      await requireMember(tx, session, input.ownerId)
      const [current] = await tx.query(`select ${RISK_COLUMNS} from risks where id = $1 and project_id = $2`, [idParam(c, 'riskId'), project.id])
      if (!current) throw new AppError(404, 'No se encontró el riesgo.')
      const next = { ...current, ...input } as any
      await tx.query('update risks set title = $2, probability = $3, impact = $4, response = $5, owner_id = $6, status = $7 where id = $1', [
        next.id, next.title, next.probability, next.impact, next.response, next.ownerId, next.status,
      ])
      await log(tx, session, project.id, next.status === 'closed' && current.status === 'open' ? 'risk.closed' : 'risk.updated', next.title)
    })
    return c.body(null, 204)
  })

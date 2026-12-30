import { Hono } from 'hono'
import { createsCycle } from '../../domain/schedule'
import type { Task } from '../../domain/types'
import type { Queryable } from '../db'
import { AppError, authorize, body, findProject, idParam, log, requireMember, type Env, type Session } from '../http'
import * as schema from '../schemas'
import { TASK_COLUMNS } from './projects'

type StoredTask = Task & { projectId: string; code: string }

async function findTask(db: Queryable, session: Session, id: string, lock = false) {
  const [task] = await db.query<StoredTask>(
    `select ${TASK_COLUMNS}, p.code from tasks t join projects p on p.id = t.project_id
      where t.id = $1 and p.org_id = $2 ${lock ? 'for update of t' : ''}`,
    [id, session.orgId],
  )
  if (!task) throw new AppError(404, 'No se encontró la tarea.')
  return task
}

async function pendingDependencies(db: Queryable, taskId: string) {
  return db.query(
    `select t.number, t.title from task_dependencies d join tasks t on t.id = d.depends_on_id
      where d.task_id = $1 and t.status <> 'done' order by t.number`,
    [taskId],
  )
}

const label = (task: Pick<StoredTask, 'code' | 'number' | 'title'>) => `${task.code}-${task.number} ${task.title}`

export const projectTasks = new Hono<Env>().post('/:id/tasks', async (c) => {
  const session = authorize(c, 'editTasks')
  const input = await body(c, schema.createTask)
  if (input.dueDate < input.startDate) throw new AppError(400, 'La fecha de entrega no puede ser anterior al inicio.')
  const id = await c.get('db').transaction(async (tx) => {
    const project = await findProject(tx, session, idParam(c))
    await requireMember(tx, session, input.assigneeId)
    // Taking the number from the project row keeps it unique when two people create tasks at once.
    const [{ number }] = await tx.query(
      'update projects set next_task_number = next_task_number + 1 where id = $1 returning next_task_number - 1 as number',
      [project.id],
    )
    const status = input.status ?? 'todo'
    const [task] = await tx.query(
      `insert into tasks (project_id, number, title, description, status, priority, assignee_id, start_date, due_date, planned_cost, progress, position, completed_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, case when $5 = 'done' then now() end) returning id`,
      [project.id, number, input.title, input.description ?? '', status, input.priority ?? 'medium', input.assigneeId ?? null, input.startDate,
        input.dueDate, input.plannedCost ?? 0, status === 'done' ? 100 : (input.progress ?? 0), input.position ?? number * 1000],
    )
    await log(tx, session, project.id, 'task.created', `${project.code}-${number} ${input.title}`)
    return task.id
  })
  return c.json({ id }, 201)
})

export const tasks = new Hono<Env>()
  .patch('/:id', async (c) => {
    const session = authorize(c, 'editTasks')
    const { version, ...input } = await body(c, schema.updateTask)
    const result = await c.get('db').transaction(async (tx) => {
      const current = await findTask(tx, session, idParam(c), true)
      if (current.version !== version) throw new AppError(409, 'Otra persona cambió esta tarea. Revisa la versión nueva y vuelve a intentar.')
      const next = { ...current, ...input }
      if (next.dueDate < next.startDate) throw new AppError(400, 'La fecha de entrega no puede ser anterior al inicio.')
      await requireMember(tx, session, input.assigneeId)

      const statusChanged = next.status !== current.status
      if (statusChanged && next.status !== 'todo') {
        const pending = await pendingDependencies(tx, current.id)
        if (pending.length) throw new AppError(409, `Primero hay que terminar ${pending.map((p) => `${current.code}-${p.number}`).join(', ')}.`)
      }
      if (next.status === 'done') next.progress = 100
      else if (statusChanged && current.status === 'done' && input.progress === undefined) next.progress = 90

      await tx.query(
        `update tasks set title = $2, description = $3, status = $4, priority = $5, assignee_id = $6, start_date = $7, due_date = $8,
                planned_cost = $9, progress = $10, position = $11, version = version + 1,
                completed_at = case when $4 = 'done' then coalesce(completed_at, now()) end
          where id = $1`,
        [next.id, next.title, next.description, next.status, next.priority, next.assigneeId, next.startDate, next.dueDate, next.plannedCost, next.progress, next.position],
      )
      if (statusChanged) await log(tx, session, next.projectId, `task.${next.status}`, label(next))
      else if (Object.keys(input).some((key) => key !== 'position')) await log(tx, session, next.projectId, 'task.updated', label(next))
      return { version: current.version + 1 }
    })
    return c.json(result)
  })
  .delete('/:id', async (c) => {
    const session = authorize(c, 'editTasks')
    await c.get('db').transaction(async (tx) => {
      const task = await findTask(tx, session, idParam(c), true)
      await tx.query('delete from tasks where id = $1', [task.id])
      await log(tx, session, task.projectId, 'task.deleted', label(task))
    })
    return c.body(null, 204)
  })
  .post('/:id/dependencies', async (c) => {
    const session = authorize(c, 'editTasks')
    const { dependsOnId } = await body(c, schema.dependency)
    await c.get('db').transaction(async (tx) => {
      const task = await findTask(tx, session, idParam(c))
      const other = await findTask(tx, session, dependsOnId)
      if (other.projectId !== task.projectId) throw new AppError(400, 'Las dos tareas deben ser del mismo proyecto.')
      // Lock the project so two people cannot close a loop at the same time.
      await tx.query('select 1 from projects where id = $1 for update', [task.projectId])
      const all = await tx.query<StoredTask>(`select ${TASK_COLUMNS} from tasks t where t.project_id = $1`, [task.projectId])
      if (createsCycle(all, task.id, other.id)) throw new AppError(409, `${task.code}-${other.number} ya espera a esta tarea.`)
      await tx.query('insert into task_dependencies (task_id, depends_on_id) values ($1, $2) on conflict do nothing', [task.id, other.id])
      await log(tx, session, task.projectId, 'task.updated', label(task))
    })
    return c.body(null, 204)
  })
  .delete('/:id/dependencies/:dependsOnId', async (c) => {
    const session = authorize(c, 'editTasks')
    const task = await findTask(c.get('db'), session, idParam(c))
    await c.get('db').query('delete from task_dependencies where task_id = $1 and depends_on_id = $2', [task.id, idParam(c, 'dependsOnId')])
    return c.body(null, 204)
  })
  .get('/:id/comments', async (c) => {
    const task = await findTask(c.get('db'), c.get('session'), idParam(c))
    const rows = await c.get('db').query(
      `select c.id, u.name as "userName", c.body, c.created_at as "createdAt" from comments c left join users u on u.id = c.user_id
        where c.task_id = $1 order by c.created_at`,
      [task.id],
    )
    return c.json(rows)
  })
  .post('/:id/comments', async (c) => {
    const session = authorize(c, 'comment')
    const input = await body(c, schema.comment)
    const task = await findTask(c.get('db'), session, idParam(c))
    await c.get('db').query('insert into comments (task_id, user_id, body) values ($1, $2, $3)', [task.id, session.userId, input.body])
    await log(c.get('db'), session, task.projectId, 'task.commented', label(task))
    return c.body(null, 201)
  })

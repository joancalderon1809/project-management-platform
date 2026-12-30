import { Hono } from 'hono'
import { z } from 'zod'
import { randomToken, sha256 } from '../crypto'
import type { Queryable } from '../db'
import { AppError, authorize, body, idParam, log, type Env } from '../http'
import * as schema from '../schemas'

/** Team changes happen one at a time, so two of them cannot leave the team without an administrator. */
const lockTeam = (tx: Queryable, orgId: string) => tx.query('select 1 from organizations where id = $1 for update', [orgId])

async function keepOneAdmin(tx: Queryable, orgId: string) {
  const admins = await tx.query(`select 1 from memberships where org_id = $1 and role = 'admin'`, [orgId])
  if (!admins.length) throw new AppError(409, 'El equipo necesita al menos un administrador.')
}

export const team = new Hono<Env>()
  .get('/me', async (c) => {
    const session = c.get('session')
    const [org] = await c.get('db').query('select name from organizations where id = $1', [session.orgId])
    return c.json({ id: session.userId, name: session.name, email: session.email, role: session.role, organization: org.name })
  })
  .get('/members', async (c) => {
    const members = await c.get('db').query(
      `select u.id, u.name, u.email, m.role from memberships m join users u on u.id = m.user_id where m.org_id = $1 order by u.name`,
      [c.get('session').orgId],
    )
    return c.json(members)
  })
  .post('/invitations', async (c) => {
    const session = authorize(c, 'manageTeam')
    const input = await body(c, schema.invite)
    const db = c.get('db')
    const [existing] = await db.query('select 1 from users where email = $1', [input.email])
    if (existing) throw new AppError(409, 'Ya existe una cuenta con ese correo.')
    const token = randomToken()
    await db.query(
      `insert into invitations (token_hash, org_id, email, role, expires_at) values ($1, $2, $3, $4, now() + interval '7 days')`,
      [await sha256(token), session.orgId, input.email, input.role],
    )
    await log(db, session, null, 'member.invited', input.email)
    return c.json({ token }, 201)
  })
  .patch('/members/:id', async (c) => {
    const session = authorize(c, 'manageTeam')
    const { role } = await body(c, z.object({ role: schema.role }))
    await c.get('db').transaction(async (tx) => {
      await lockTeam(tx, session.orgId)
      const [member] = await tx.query(
        `update memberships m set role = $3 from users u where m.org_id = $1 and m.user_id = $2 and u.id = m.user_id returning u.name`,
        [session.orgId, idParam(c), role],
      )
      if (!member) throw new AppError(404, 'No se encontró a esa persona.')
      await keepOneAdmin(tx, session.orgId)
      await log(tx, session, null, 'member.role', `${member.name}: ${role}`)
    })
    return c.body(null, 204)
  })
  .delete('/members/:id', async (c) => {
    const session = authorize(c, 'manageTeam')
    if (idParam(c) === session.userId) throw new AppError(409, 'No puedes quitarte del equipo a ti mismo.')
    await c.get('db').transaction(async (tx) => {
      await lockTeam(tx, session.orgId)
      const [member] = await tx.query(
        'delete from users where id in (select user_id from memberships where org_id = $1 and user_id = $2) returning name',
        [session.orgId, idParam(c)],
      )
      if (!member) throw new AppError(404, 'No se encontró a esa persona.')
      await log(tx, session, null, 'member.removed', member.name)
    })
    return c.body(null, 204)
  })
  .get('/activity', async (c) => {
    const rows = await c.get('db').query(
      `select a.id::int, u.name as "userName", p.code as "projectCode", a.action, a.detail, a.created_at as "createdAt"
         from activity a left join users u on u.id = a.user_id left join projects p on p.id = a.project_id
        where a.org_id = $1 order by a.id desc limit 100`,
      [c.get('session').orgId],
    )
    return c.json(rows)
  })
  .get('/my-tasks', async (c) => {
    const session = c.get('session')
    const rows = await c.get('db').query(
      `select t.id, t.project_id as "projectId", p.code || '-' || t.number as key, t.title, t.status, t.priority,
              t.due_date::text as "dueDate", t.progress, p.name as "projectName"
         from tasks t join projects p on p.id = t.project_id
        where p.org_id = $1 and p.status = 'active' and t.assignee_id = $2 and t.status <> 'done'
        order by t.due_date, t.priority = 'high' desc`,
      [session.orgId, session.userId],
    )
    return c.json(rows)
  })

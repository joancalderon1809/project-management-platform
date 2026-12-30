import { Hono } from 'hono'
import type { MiddlewareHandler } from 'hono'
import { hashPassword, randomToken, sha256, verifyPassword } from '../crypto'
import type { Queryable } from '../db'
import { AppError, body, type Ctx, type Env } from '../http'
import * as schema from '../schemas'

const MAX_ATTEMPTS = 8

async function openSession(db: Queryable, userId: string) {
  const token = randomToken()
  await db.query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '14 days')`, [
    await sha256(token),
    userId,
  ])
  return token
}

const bearer = (c: Ctx) => c.req.header('authorization')?.replace(/^Bearer /, '') ?? ''

export const requireSession: MiddlewareHandler<Env> = async (c, next) => {
  const [session] = await c.get('db').query(
    `select u.id as "userId", u.name, u.email, m.org_id as "orgId", m.role
       from sessions s join users u on u.id = s.user_id join memberships m on m.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now()`,
    [await sha256(bearer(c))],
  )
  if (!session) throw new AppError(401, 'Tu sesión terminó. Vuelve a entrar.')
  c.set('session', session as Env['Variables']['session'])
  await next()
}

export const auth = new Hono<Env>()
  .post('/register', async (c) => {
    const input = await body(c, schema.register)
    const passwordHash = await hashPassword(input.password, c.get('options').passwordIterations)
    const token = await c.get('db').transaction(async (tx) => {
      const [user] = await tx.query(
        'insert into users (name, email, password_hash) values ($1, $2, $3) on conflict (email) do nothing returning id',
        [input.name, input.email, passwordHash],
      )
      if (!user) throw new AppError(409, 'Ya existe una cuenta con ese correo.')
      const [org] = await tx.query('insert into organizations (name) values ($1) returning id', [input.organization])
      await tx.query(`insert into memberships (org_id, user_id, role) values ($1, $2, 'admin')`, [org.id, user.id])
      return openSession(tx, user.id)
    })
    return c.json({ token }, 201)
  })
  .post('/login', async (c) => {
    const input = await body(c, schema.login)
    const db = c.get('db')
    await db.query(`delete from login_attempts where attempted_at < now() - interval '15 minutes'`)
    const [{ attempts }] = await db.query('select count(*)::int as attempts from login_attempts where email = $1', [input.email])
    if (attempts >= MAX_ATTEMPTS) throw new AppError(429, 'Demasiados intentos. Espera 15 minutos.')

    const [user] = await db.query('select id, password_hash from users where email = $1', [input.email])
    // Hash anyway when the account does not exist, so the response time does not reveal it.
    const valid = user
      ? await verifyPassword(input.password, user.password_hash)
      : (await hashPassword(input.password, c.get('options').passwordIterations), false)
    if (!valid) {
      await db.query('insert into login_attempts (email) values ($1)', [input.email])
      throw new AppError(401, 'El correo o la contraseña no coinciden.')
    }
    await db.query('delete from login_attempts where email = $1', [input.email])
    await db.query('delete from sessions where expires_at < now()')
    return c.json({ token: await openSession(db, user.id) })
  })
  .post('/accept-invite', async (c) => {
    const input = await body(c, schema.acceptInvite)
    const passwordHash = await hashPassword(input.password, c.get('options').passwordIterations)
    const token = await c.get('db').transaction(async (tx) => {
      const [invitation] = await tx.query(
        `update invitations set accepted_at = now()
          where token_hash = $1 and accepted_at is null and expires_at > now()
          returning org_id, email, role`,
        [await sha256(input.token)],
      )
      if (!invitation) throw new AppError(400, 'La invitación venció o ya se usó. Pide una nueva.')
      const [user] = await tx.query(
        'insert into users (name, email, password_hash) values ($1, $2, $3) on conflict (email) do nothing returning id',
        [input.name, invitation.email, passwordHash],
      )
      if (!user) throw new AppError(409, 'Ya existe una cuenta con ese correo.')
      await tx.query('insert into memberships (org_id, user_id, role) values ($1, $2, $3)', [invitation.org_id, user.id, invitation.role])
      return openSession(tx, user.id)
    })
    return c.json({ token }, 201)
  })
  .post('/logout', async (c) => {
    await c.get('db').query('delete from sessions where token_hash = $1', [await sha256(bearer(c))])
    return c.body(null, 204)
  })

import { Hono } from 'hono'
import type { Db } from './db'
import { AppError, type Env, type Options } from './http'
import { auth, requireSession } from './routes/auth'
import { projects } from './routes/projects'
import { projectTasks, tasks } from './routes/tasks'
import { team } from './routes/team'

/** The whole API. It only needs a database, so it runs in Node, in tests and in the browser. */
export function createApp(db: Db, options: Options = {}) {
  const app = new Hono<Env>().basePath('/api')
  app.use(async (c, next) => {
    c.set('db', db)
    c.set('options', options)
    await next()
  })
  app.get('/health', async (c) => {
    await db.query('select 1')
    return c.json({ status: 'ok' })
  })
  app.route('/auth', auth)
  app.use(requireSession)
  app.route('/projects', projects)
  app.route('/projects', projectTasks)
  app.route('/tasks', tasks)
  app.route('/', team)

  app.notFound((c) => c.json({ error: 'No se encontró.' }, 404))
  app.onError((error, c) => {
    if (error instanceof AppError) return c.json({ error: error.message }, error.status)
    console.error(error)
    return c.json({ error: 'Algo falló de nuestro lado. Vuelve a intentar.' }, 500)
  })
  return app
}

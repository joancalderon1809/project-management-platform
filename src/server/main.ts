import { readFile, readdir } from 'node:fs/promises'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import { createApp } from './app'
import { embeddedDb, migrate } from './db'
import { postgresDb } from './postgres'
import { seed } from './seed'

const { DATABASE_URL, PORT = '3000', SEED } = process.env

const db = DATABASE_URL ? postgresDb(DATABASE_URL) : await embeddedDb('.data')
const files = (await readdir('migrations')).filter((name) => name.endsWith('.sql'))
await migrate(db, await Promise.all(files.map(async (name) => ({ name, sql: await readFile(`migrations/${name}`, 'utf8') }))))
if (SEED === 'true') await seed(db)

const server = new Hono()
server.use(
  secureHeaders({
    contentSecurityPolicy: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], frameAncestors: ["'none'"] },
  }),
)
server.route('/', createApp(db))
server.use(serveStatic({ root: './dist/web' }))
server.get('*', serveStatic({ path: './dist/web/index.html' }))

const listener = serve({ fetch: server.fetch, port: Number(PORT) }, () => console.log(`Listo en http://localhost:${PORT}`))
process.on('SIGTERM', () => listener.close(() => void db.close()))

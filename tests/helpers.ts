import { readFile } from 'node:fs/promises'
import { createApp } from '../src/server/app'
import { embeddedDb, migrate } from '../src/server/db'
import { postgresDb } from '../src/server/postgres'

const testUrl = process.env.TEST_DATABASE_URL

/** A clean database per test file. Uses a real PostgreSQL server when TEST_DATABASE_URL is set. */
export async function startApp() {
  const db = testUrl ? postgresDb(testUrl) : await embeddedDb()
  if (testUrl) await db.exec('drop schema public cascade; create schema public;')
  await migrate(db, [{ name: '001_initial.sql', sql: await readFile('migrations/001_initial.sql', 'utf8') }])
  const app = createApp(db, { passwordIterations: 1000 })

  async function call(method: string, path: string, token = '', body?: unknown) {
    const response = await app.request(`/api${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await response.text()
    return { status: response.status, data: text ? JSON.parse(text) : null }
  }

  const password = 'clave-de-prueba'
  const register = async (name: string) =>
    (await call('POST', '/auth/register', '', { name, email: `${name}@prueba.pe`, password, organization: `Equipo de ${name}` })).data.token as string
  const join = async (admin: string, name: string, role: string) => {
    const invitation = await call('POST', '/invitations', admin, { email: `${name}@prueba.pe`, role })
    return (await call('POST', '/auth/accept-invite', '', { token: invitation.data.token, name, password })).data.token as string
  }
  const project = async (token: string, code = 'APP') =>
    (await call('POST', '/projects', token, { code, name: `Proyecto ${code}`, startDate: '2026-01-01', endDate: '2026-12-31', budget: 10000 })).data.id as string
  const task = async (token: string, projectId: string, title: string, extra = {}) =>
    (await call('POST', `/projects/${projectId}/tasks`, token, { title, startDate: '2026-01-01', dueDate: '2026-01-10', plannedCost: 1000, ...extra })).data.id as string
  const detail = async (token: string, projectId: string) => (await call('GET', `/projects/${projectId}`, token)).data

  return { db, app, call, register, join, project, task, detail, password }
}

import initial from '../../migrations/001_initial.sql?raw'
import { createApp } from '../server/app'
import { embeddedDb, migrate } from '../server/db'
import { seed } from '../server/seed'
import { useTransport } from './api'

/** Browser edition: the same API and the same PostgreSQL, running inside this tab. */
export async function startBrowserServer() {
  const db = await embeddedDb('idb://project-management')
  await migrate(db, [{ name: '001_initial.sql', sql: initial }])
  await seed(db)
  const app = createApp(db)
  useTransport(async (path, init) => app.request(path, init))
}

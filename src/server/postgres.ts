import pg from 'pg'
import type { Db } from './db'

export function postgresDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString, max: 10 })
  return {
    query: async (sql, params) => (await pool.query(sql, params)).rows,
    async transaction(work) {
      const client = await pool.connect()
      try {
        await client.query('begin')
        const result = await work({ query: async (sql, params) => (await client.query(sql, params)).rows })
        await client.query('commit')
        return result
      } catch (error) {
        await client.query('rollback')
        throw error
      } finally {
        client.release()
      }
    },
    exec: async (sql) => void (await pool.query(sql)),
    close: () => pool.end(),
  }
}

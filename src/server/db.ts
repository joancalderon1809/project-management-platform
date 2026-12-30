export type Row = Record<string, any>

export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>
}

export interface Db extends Queryable {
  /** Runs everything in one transaction and rolls back if `work` throws. */
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>
  exec(sql: string): Promise<void>
  close(): Promise<void>
}

/** PostgreSQL compiled to WebAssembly. Used in development, in tests and in the browser edition. */
export async function embeddedDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite')
  const pg = await PGlite.create(dataDir)
  return {
    query: async (sql, params) => (await pg.query(sql, params)).rows as any,
    transaction: (work) =>
      pg.transaction((tx) => work({ query: async (sql, params) => (await tx.query(sql, params)).rows as any })) as any,
    exec: async (sql) => void (await pg.exec(sql)),
    close: () => pg.close(),
  }
}

/** Applies each migration once, in order. */
export async function migrate(db: Db, migrations: { name: string; sql: string }[]) {
  await db.exec('create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())')
  const applied = new Set((await db.query('select name from migrations')).map((row) => row.name))
  for (const { name, sql } of [...migrations].sort((a, b) => a.name.localeCompare(b.name))) {
    if (applied.has(name)) continue
    await db.exec(`begin;\n${sql}\ninsert into migrations (name) values ('${name}');\ncommit;`)
  }
}

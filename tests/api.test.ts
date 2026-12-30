import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { seed, SAMPLE_LOGIN } from '../src/server/seed'
import { startApp } from './helpers'

let t: Awaited<ReturnType<typeof startApp>>
let admin: string
beforeAll(async () => {
  t = await startApp()
  admin = await t.register('ana')
})
afterAll(() => t.db.close())

describe('cuentas', () => {
  it('pide sesión para ver datos', async () => {
    expect((await t.call('GET', '/projects')).status).toBe(401)
  })

  it('no guarda la contraseña ni el token tal como llegan', async () => {
    const [user] = await t.db.query('select password_hash from users limit 1')
    const [session] = await t.db.query('select token_hash from sessions limit 1')
    expect(user.password_hash).not.toContain(t.password)
    expect(session.token_hash).not.toBe(admin)
  })

  it('cierra la sesión de verdad', async () => {
    const { data } = await t.call('POST', '/auth/login', '', { email: 'ana@prueba.pe', password: t.password })
    expect((await t.call('GET', '/me', data.token)).status).toBe(200)
    await t.call('POST', '/auth/logout', data.token)
    expect((await t.call('GET', '/me', data.token)).status).toBe(401)
  })

  it('bloquea después de ocho intentos fallidos', async () => {
    await t.register('beto')
    const attempt = (password: string) => t.call('POST', '/auth/login', '', { email: 'beto@prueba.pe', password })
    for (let i = 0; i < 8; i++) expect((await attempt('incorrecta')).status).toBe(401)
    expect((await attempt(t.password)).status).toBe(429)
  })

  it('una invitación sirve una sola vez', async () => {
    const { data } = await t.call('POST', '/invitations', admin, { email: 'una@prueba.pe', role: 'viewer' })
    const accept = () => t.call('POST', '/auth/accept-invite', '', { token: data.token, name: 'Una', password: t.password })
    expect((await accept()).status).toBe(201)
    expect((await accept()).status).toBe(400)
  })
})

describe('permisos', () => {
  it('un equipo no ve ni cambia los datos de otro', async () => {
    const projectId = await t.project(admin, 'PRIVADO')
    const taskId = await t.task(admin, projectId, 'Secreta')
    const outsider = await t.register('carla')
    expect((await t.call('GET', `/projects/${projectId}`, outsider)).status).toBe(404)
    expect((await t.call('PATCH', `/tasks/${taskId}`, outsider, { version: 1, title: 'Cambiada' })).status).toBe(404)
    expect((await t.call('GET', `/tasks/${taskId}/comments`, outsider)).status).toBe(404)
    expect((await t.call('GET', '/projects', outsider)).data).toEqual([])
  })

  it('no deja asignar una tarea a alguien de otro equipo', async () => {
    const projectId = await t.project(admin, 'AJENO')
    const [carla] = await t.db.query(`select id from users where email = 'carla@prueba.pe'`)
    const result = await t.call('POST', `/projects/${projectId}/tasks`, admin, { title: 'X', startDate: '2026-01-01', dueDate: '2026-01-02', assigneeId: carla.id })
    expect(result.status).toBe(400)
  })

  it('cada rol hace solo lo suyo', async () => {
    const viewer = await t.join(admin, 'vero', 'viewer')
    const member = await t.join(admin, 'memo', 'member')
    const projectId = await t.project(admin, 'ROLES')
    const newTask = { title: 'Nueva', startDate: '2026-01-01', dueDate: '2026-01-02' }
    expect((await t.call('GET', `/projects/${projectId}`, viewer)).status).toBe(200)
    expect((await t.call('POST', `/projects/${projectId}/tasks`, viewer, newTask)).status).toBe(403)
    expect((await t.call('POST', `/projects/${projectId}/tasks`, member, newTask)).status).toBe(201)
    expect((await t.call('DELETE', `/projects/${projectId}`, member)).status).toBe(403)
    expect((await t.call('POST', '/invitations', member, { email: 'x@prueba.pe', role: 'admin' })).status).toBe(403)
  })

  it('el equipo nunca se queda sin administrador', async () => {
    const { data: me } = await t.call('GET', '/me', admin)
    expect((await t.call('PATCH', `/members/${me.id}`, admin, { role: 'viewer' })).status).toBe(409)
    expect((await t.call('DELETE', `/members/${me.id}`, admin)).status).toBe(409)
    expect((await t.call('GET', '/me', admin)).data.role).toBe('admin')
  })
})

describe('tareas', () => {
  it('no deja empezar una tarea si falta terminar otra', async () => {
    const projectId = await t.project(admin, 'ORDEN')
    const first = await t.task(admin, projectId, 'Primera')
    const second = await t.task(admin, projectId, 'Segunda', { startDate: '2026-01-11', dueDate: '2026-01-20' })
    await t.call('POST', `/tasks/${second}/dependencies`, admin, { dependsOnId: first })

    const blocked = await t.call('PATCH', `/tasks/${second}`, admin, { version: 1, status: 'doing' })
    expect(blocked).toMatchObject({ status: 409, data: { error: 'Primero hay que terminar ORDEN-1.' } })
    await t.call('PATCH', `/tasks/${first}`, admin, { version: 1, status: 'done' })
    expect((await t.call('PATCH', `/tasks/${second}`, admin, { version: 1, status: 'doing' })).status).toBe(200)

    const loop = await t.call('POST', `/tasks/${first}/dependencies`, admin, { dependsOnId: second })
    expect(loop.status).toBe(409)
  })

  it('no pisa el cambio de otra persona', async () => {
    const projectId = await t.project(admin, 'VERSION')
    const id = await t.task(admin, projectId, 'Compartida')
    expect((await t.call('PATCH', `/tasks/${id}`, admin, { version: 1, title: 'Primer cambio' })).status).toBe(200)
    expect((await t.call('PATCH', `/tasks/${id}`, admin, { version: 1, title: 'Segundo cambio' })).status).toBe(409)
    expect((await t.detail(admin, projectId)).tasks[0].title).toBe('Primer cambio')
  })

  it('numera bien aunque se creen varias a la vez', async () => {
    const projectId = await t.project(admin, 'VARIAS')
    await Promise.all(['a', 'b', 'c', 'd', 'e'].map((title) => t.task(admin, projectId, title)))
    const numbers = (await t.detail(admin, projectId)).tasks.map((task: any) => task.number).sort()
    expect(numbers).toEqual([1, 2, 3, 4, 5])
  })

  it('terminar una tarea la deja al 100%', async () => {
    const projectId = await t.project(admin, 'FIN')
    const id = await t.task(admin, projectId, 'Cerrar')
    await t.call('PATCH', `/tasks/${id}`, admin, { version: 1, status: 'done' })
    expect((await t.detail(admin, projectId)).tasks[0].progress).toBe(100)
  })
})

describe('costos y riesgos', () => {
  it('los gastos cambian los indicadores del proyecto', async () => {
    const projectId = await t.project(admin, 'COSTOS')
    await t.task(admin, projectId, 'Mitad', { progress: 50 })
    const created = await t.call('POST', `/projects/${projectId}/expenses`, admin, { description: 'Licencia', category: 'software', amount: 1000, spentOn: '2026-01-05' })
    expect((await t.detail(admin, projectId)).metrics).toMatchObject({ earned: 500, spent: 1000, cpi: 0.5 })
    await t.call('DELETE', `/projects/${projectId}/expenses/${created.data.id}`, admin)
    expect((await t.detail(admin, projectId)).metrics.spent).toBe(0)
  })

  it('explica qué corregir', async () => {
    const projectId = await t.project(admin, 'ERRORES')
    const result = await t.call('POST', `/projects/${projectId}/expenses`, admin, { description: '', category: 'software', amount: 10, spentOn: '2026-01-05' })
    expect(result).toMatchObject({ status: 400, data: { error: 'Escribe una descripción.' } })
  })

  it('cierra un riesgo y lo deja en el historial', async () => {
    const projectId = await t.project(admin, 'RIESGO')
    const { data } = await t.call('POST', `/projects/${projectId}/risks`, admin, { title: 'Proveedor único', probability: 4, impact: 5 })
    await t.call('PATCH', `/projects/${projectId}/risks/${data.id}`, admin, { status: 'closed' })
    const detail = await t.detail(admin, projectId)
    expect(detail.risks[0].status).toBe('closed')
    expect(detail.activity[0]).toMatchObject({ action: 'risk.closed', detail: 'Proveedor único', userName: 'ana' })
  })
})

it('los datos de ejemplo se cargan una sola vez y abren sin errores', async () => {
  await seed(t.db, 1000)
  await seed(t.db, 1000)
  const { data } = await t.call('POST', '/auth/login', '', SAMPLE_LOGIN)
  const { data: list } = await t.call('GET', '/projects', data.token)
  expect(list).toHaveLength(4)
  for (const project of list) expect((await t.detail(data.token, project.id)).tasks.filter((task: any) => task.dateConflict)).toEqual([])
})

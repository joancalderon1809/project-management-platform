import { addDays, today } from '../domain/dates'
import { hashPassword } from './crypto'
import type { Db } from './db'

export const SAMPLE_LOGIN = { email: 'lucia@ejemplo.pe', password: 'proyectos-2026' }

const people = [
  { key: 'lucia', name: 'Lucía Paredes', role: 'admin' },
  { key: 'diego', name: 'Diego Quispe', role: 'manager' },
  { key: 'mariana', name: 'Mariana Soto', role: 'member' },
  { key: 'andres', name: 'Andrés Vega', role: 'member' },
  { key: 'rosa', name: 'Rosa Huamán', role: 'viewer' },
]

// Days are relative to today, so the sample never looks abandoned.
type SampleTask = [title: string, start: number, due: number, cost: number, progress: number, status: string, priority: string, person: string, dependsOn?: number[]]

const projects: { code: string; name: string; description: string; manager: string; start: number; end: number; budget: number; tasks: SampleTask[]; expenses: [string, string, number, number][]; risks: [string, number, number, string, string][] }[] = [
  {
    code: 'PEDIDOS', name: 'Aplicación de pedidos', description: 'Que los clientes hagan y sigan sus pedidos desde el celular.', manager: 'diego', start: -62, end: 40, budget: 92000,
    tasks: [
      ['Entrevistar a clientes y vendedores', -62, -53, 6000, 100, 'done', 'high', 'mariana'],
      ['Definir el alcance de la primera versión', -52, -46, 4000, 100, 'done', 'high', 'diego', [1]],
      ['Diseñar las pantallas', -45, -30, 11000, 100, 'done', 'medium', 'mariana', [2]],
      ['Preparar la base de datos y la API', -45, -30, 16000, 100, 'done', 'high', 'andres', [2]],
      ['Programar el registro de pedidos', -29, -5, 18000, 70, 'doing', 'high', 'andres', [3, 4]],
      ['Conectar el pago con tarjeta', -12, 8, 12000, 25, 'doing', 'high', 'andres', [4]],
      ['Mostrar el estado del pedido', -4, 12, 9000, 0, 'todo', 'medium', 'mariana', [5]],
      ['Probar con diez clientes', 13, 24, 7000, 0, 'todo', 'high', 'mariana', [6, 7]],
      ['Publicar en las tiendas', 25, 31, 3000, 0, 'todo', 'medium', 'diego', [8]],
      ['Capacitar a los vendedores', 25, 38, 6000, 0, 'todo', 'low', 'mariana', [8]],
    ],
    expenses: [['Equipo, primer mes', 'people', 24500, -34], ['Equipo, segundo mes', 'people', 27800, -4], ['Licencias de diseño', 'software', 1900, -44], ['Servidores', 'services', 2300, -10], ['Celulares de prueba', 'hardware', 4600, -18]],
    risks: [['El banco demora la aprobación de los pagos', 4, 4, 'Avanzar con pago contra entrega mientras llega la aprobación.', 'diego'], ['Los clientes prefieren seguir pidiendo por WhatsApp', 3, 4, 'Probar con diez clientes antes de publicar.', 'mariana'], ['Pedidos de cambios fuera del alcance', 4, 3, 'Anotarlos para la segunda versión.', 'diego']],
  },
  {
    code: 'ALMACEN', name: 'Control de inventario del almacén', description: 'Reemplazar los cuadernos por un registro con código de barras.', manager: 'lucia', start: -40, end: 55, budget: 58000,
    tasks: [
      ['Contar y ordenar los productos', -40, -29, 5000, 100, 'done', 'high', 'rosa'],
      ['Elegir los lectores de código', -35, -26, 2000, 100, 'done', 'medium', 'diego'],
      ['Registrar entradas y salidas', -28, -2, 17000, 100, 'done', 'high', 'andres', [1]],
      ['Alertas de productos por agotarse', -1, 9, 8000, 35, 'doing', 'medium', 'andres', [3]],
      ['Reporte de pérdidas y mermas', 3, 20, 9000, 0, 'todo', 'medium', 'mariana', [3]],
      ['Instalar los lectores', 10, 18, 11000, 0, 'todo', 'high', 'diego', [2, 4]],
      ['Capacitar al turno de noche', 21, 30, 4000, 0, 'todo', 'medium', 'diego', [6]],
    ],
    expenses: [['Equipo, primer mes', 'people', 19000, -9], ['Conteo inicial', 'services', 4200, -28], ['Etiquetas', 'other', 850, -20]],
    risks: [['Señal débil al fondo del almacén', 3, 3, 'Medir la señal antes de instalar los lectores.', 'diego'], ['El turno de noche no registra las salidas', 3, 5, 'Capacitar primero a los jefes de turno.', 'lucia']],
  },
  {
    code: 'NUBE', name: 'Migración de servidores a la nube', description: 'Mover los sistemas internos y apagar el servidor de la oficina.', manager: 'diego', start: -75, end: 18, budget: 74000,
    tasks: [
      ['Listar los sistemas y sus dependencias', -75, -64, 7000, 100, 'done', 'high', 'andres'],
      ['Preparar copias de seguridad', -63, -52, 8000, 100, 'done', 'high', 'andres', [1]],
      ['Migrar el correo y los archivos', -51, -30, 16000, 100, 'done', 'medium', 'andres', [2]],
      ['Migrar el sistema contable', -29, -6, 21000, 55, 'doing', 'high', 'andres', [3]],
      ['Probar la recuperación ante fallas', -5, 6, 9000, 0, 'todo', 'high', 'mariana', [4]],
      ['Apagar el servidor de la oficina', 7, 12, 5000, 0, 'todo', 'low', 'diego', [5]],
    ],
    expenses: [['Equipo, primer mes', 'people', 21000, -45], ['Equipo, segundo mes', 'people', 23500, -15], ['Servicios en la nube', 'services', 9800, -8], ['Consultoría contable', 'services', 6900, -12]],
    risks: [['El sistema contable falla durante el cierre del mes', 3, 5, 'Migrar solo después del día 10.', 'diego'], ['El costo mensual supera lo previsto', 4, 4, 'Poner límites y alertas de consumo.', 'lucia']],
  },
  {
    code: 'SOPORTE', name: 'Mesa de ayuda interna', description: 'Un solo lugar para pedir soporte y medir cuánto demora.', manager: 'lucia', start: -15, end: 75, budget: 31000,
    tasks: [
      ['Revisar los pedidos del último trimestre', -15, -7, 3000, 100, 'done', 'medium', 'mariana'],
      ['Definir los tiempos de respuesta', -6, 2, 3000, 80, 'review', 'high', 'lucia', [1]],
      ['Configurar la herramienta', 3, 20, 9000, 0, 'todo', 'medium', 'andres', [2]],
      ['Escribir las preguntas frecuentes', 3, 25, 5000, 0, 'todo', 'low', 'mariana', [1]],
      ['Lanzar con dos áreas', 26, 45, 7000, 0, 'todo', 'medium', 'lucia', [3, 4]],
    ],
    expenses: [['Horas del equipo', 'people', 4900, -3]],
    risks: [['Las áreas siguen llamando por teléfono', 3, 2, 'Registrar la llamada como un pedido.', 'lucia']],
  },
]

/** Adds a team with four projects. Does nothing if it is already there. */
export async function seed(db: Db, iterations?: number) {
  const [existing] = await db.query('select 1 from users where email = $1', [SAMPLE_LOGIN.email])
  if (existing) return
  const date = today()
  const passwordHash = await hashPassword(SAMPLE_LOGIN.password, iterations)
  await db.transaction(async (tx) => {
    const [org] = await tx.query(`insert into organizations (name) values ('Equipo de ejemplo') returning id`)
    const ids: Record<string, string> = {}
    for (const person of people) {
      const [user] = await tx.query('insert into users (name, email, password_hash) values ($1, $2, $3) returning id', [person.name, `${person.key}@ejemplo.pe`, passwordHash])
      ids[person.key] = user.id
      await tx.query('insert into memberships (org_id, user_id, role) values ($1, $2, $3)', [org.id, user.id, person.role])
    }
    for (const project of projects) {
      const [{ id }] = await tx.query(
        `insert into projects (org_id, code, name, description, manager_id, start_date, end_date, budget, next_task_number) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
        [org.id, project.code, project.name, project.description, ids[project.manager], addDays(date, project.start), addDays(date, project.end), project.budget, project.tasks.length + 1],
      )
      const taskIds: string[] = []
      for (const [index, [title, start, due, cost, progress, status, priority, person]] of project.tasks.entries()) {
        const [task] = await tx.query(
          `insert into tasks (project_id, number, title, start_date, due_date, planned_cost, progress, status, priority, assignee_id, position, completed_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, case when $8 = 'done' then now() end) returning id`,
          [id, index + 1, title, addDays(date, start), addDays(date, due), cost, progress, status, priority, ids[person], (index + 1) * 1000],
        )
        taskIds.push(task.id)
      }
      for (const [index, task] of project.tasks.entries())
        for (const number of task[8] ?? []) await tx.query('insert into task_dependencies values ($1, $2)', [taskIds[index], taskIds[number - 1]])
      for (const [description, category, amount, day] of project.expenses)
        await tx.query('insert into expenses (project_id, description, category, amount, spent_on, created_by) values ($1, $2, $3, $4, $5, $6)', [id, description, category, amount, addDays(date, day), ids[project.manager]])
      for (const [title, probability, impact, response, owner] of project.risks)
        await tx.query('insert into risks (project_id, title, probability, impact, response, owner_id) values ($1, $2, $3, $4, $5, $6)', [id, title, probability, impact, response, ids[owner]])
      await tx.query(`insert into activity (org_id, project_id, user_id, action, detail) values ($1, $2, $3, 'project.created', $4)`, [org.id, id, ids[project.manager], project.name])
    }
  })
}

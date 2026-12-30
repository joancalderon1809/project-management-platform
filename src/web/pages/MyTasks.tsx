import { Link } from 'react-router-dom'
import { addDays, today } from '../../domain/dates'
import type { Priority, TaskStatus } from '../../domain/types'
import { useData } from '../api'
import { PageState } from '../components/ui'
import { PRIORITY, shortDate, STATUS } from '../format'

interface MyTask { id: string; projectId: string; key: string; title: string; status: TaskStatus; priority: Priority; dueDate: string; progress: number; projectName: string }

export function MyTasks() {
  const { data, error, reload } = useData<MyTask[]>('/my-tasks')
  if (!data) return <PageState error={error} retry={reload} />
  const now = today(), week = addDays(now, 7)
  const groups: [string, MyTask[]][] = [
    ['Atrasadas', data.filter((t) => t.dueDate < now)],
    ['Próximos 7 días', data.filter((t) => t.dueDate >= now && t.dueDate <= week)],
    ['Más adelante', data.filter((t) => t.dueDate > week)],
  ]
  return (
    <>
      <header className="page-head"><h1>Mis tareas</h1></header>
      {data.length === 0 && <div className="state"><p>No tienes tareas pendientes.</p></div>}
      {groups.filter(([, tasks]) => tasks.length).map(([title, tasks]) => (
        <section className="block" key={title}>
          <h2>{title} <span className="count">{tasks.length}</span></h2>
          <ul className="my-tasks">
            {tasks.map((t) => (
              <li key={t.id}><Link to={`/proyectos/${t.projectId}/tablero/${t.id}`}>
                <span className="key-code">{t.key}</span><span className="grow">{t.title}<small>{t.projectName}</small></span>
                {t.priority === 'high' && <span className="high">{PRIORITY.high}</span>}<span>{STATUS[t.status]}</span><time className={t.dueDate < now ? 'late' : ''}>{shortDate(t.dueDate)}</time>
              </Link></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

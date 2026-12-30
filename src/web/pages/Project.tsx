import { ArrowLeft, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import type { EarnedValue } from '../../domain/earned-value'
import type { Activity, Expense, Project as ProjectData, Risk, Task } from '../../domain/types'
import { api, useData } from '../api'
import { Board } from '../components/Board'
import { Costs } from '../components/Costs'
import { Gantt } from '../components/Gantt'
import { Risks } from '../components/Risks'
import { NewTask, TaskPanel } from '../components/TaskPanel'
import { ActivityList, ConfirmButton, ErrorNote, HealthBadge, PageState, useAction } from '../components/ui'
import { longDate, percent } from '../format'
import { useSession } from '../session'
import { ProjectForm } from './Portfolio'

export type PlannedTask = Task & { float: number; dateConflict: boolean }
export interface ProjectDetail { project: ProjectData; metrics: EarnedValue; tasks: PlannedTask[]; expenses: Expense[]; risks: Risk[]; activity: Activity[] }

const TABS = { tablero: 'Tablero', cronograma: 'Cronograma', costos: 'Costos', riesgos: 'Riesgos', historial: 'Historial' }

export function Project() {
  const { id = '', tab = 'tablero', taskId } = useParams()
  const navigate = useNavigate()
  const { allowed, nameOf } = useSession()
  const { data, error, reload } = useData<ProjectDetail>(`/projects/${id}`)
  const [dialog, setDialog] = useState<'edit' | 'task' | null>(null)
  const removal = useAction()
  if (!data) return <PageState error={error} retry={reload} />

  const { project, metrics, tasks } = data
  const base = `/proyectos/${id}`
  const open = tasks.find((t) => t.id === taskId)
  const openTask = (task: Task) => navigate(`${base}/${tab}/${task.id}`)

  return (
    <>
      <header className="page-head project-head">
        <div>
          <Link to="/" className="back"><ArrowLeft size={15} /> Proyectos</Link>
          <h1>{project.name}</h1>
          <p className="meta"><HealthBadge health={metrics.health} /> <span>{percent(metrics.progress)} de avance</span> <span>Entrega: {longDate(project.endDate)}</span> <span>{nameOf(project.managerId) ?? 'Sin jefe de proyecto'}</span></p>
        </div>
        <div className="head-actions">
          {allowed('manageProjects') && <button onClick={() => setDialog('edit')}><Pencil size={15} /> Editar</button>}
          {allowed('editTasks') && <button className="primary" onClick={() => setDialog('task')}><Plus size={16} /> Nueva tarea</button>}
        </div>
      </header>
      <nav className="tabs" aria-label="Secciones del proyecto">
        {Object.entries(TABS).map(([key, label]) => <NavLink key={key} to={`${base}/${key}`} className={key === tab ? 'active' : ''}>{label}</NavLink>)}
      </nav>
      <ErrorNote>{error}</ErrorNote>
      {tab === 'tablero' && <Board code={project.code} tasks={tasks} onOpen={openTask} reload={reload} />}
      {tab === 'cronograma' && <Gantt tasks={tasks} onOpen={openTask} />}
      {tab === 'costos' && <Costs detail={data} reload={reload} />}
      {tab === 'riesgos' && <Risks projectId={id} risks={data.risks} reload={reload} />}
      {tab === 'historial' && <ActivityList items={data.activity} />}

      {open && <TaskPanel key={`${open.id}-${open.version}`} task={open} code={project.code} tasks={tasks} reload={reload} onClose={() => navigate(`${base}/${tab}`)} />}
      {dialog === 'task' && <NewTask projectId={id} onClose={() => setDialog(null)} onCreated={reload} />}
      {dialog === 'edit' && (
        <ProjectForm title="Editar proyecto" action="Guardar" project={project} onClose={() => setDialog(null)} onSubmit={async (values) => { await api('PATCH', `/projects/${id}`, values); await reload() }} />
      )}
      {tab === 'historial' && allowed('manageProjects') && (
        <footer className="danger-zone">
          <ConfirmButton confirm="Sí, eliminar todo el proyecto" onConfirm={() => removal.run(async () => { await api('DELETE', `/projects/${id}`); navigate('/') })}>Eliminar proyecto</ConfirmButton>
          <ErrorNote>{removal.error}</ErrorNote>
        </footer>
      )}
    </>
  )
}

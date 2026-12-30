import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, today } from '../../domain/dates'
import type { EarnedValue } from '../../domain/earned-value'
import type { Project } from '../../domain/types'
import { api, useData } from '../api'
import { Avatar, Field, FormDialog, HealthBadge, options, PageState, Progress } from '../components/ui'
import { difference, index, percent, PROJECT_STATUS, shortDate, soles } from '../format'
import { useSession } from '../session'

type Summary = Project & { metrics: EarnedValue; openTasks: number; overdueTasks: number; highRisks: number }
const urgency = { critical: 0, atRisk: 1, onTrack: 2, noData: 3 }

export function Portfolio() {
  const { allowed, nameOf } = useSession()
  const { data, error, reload } = useData<Summary[]>('/projects')
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  if (!data) return <PageState error={error} retry={reload} />

  const active = data.filter((p) => p.status === 'active')
  const attention = active.filter((p) => p.metrics.health === 'critical' || p.metrics.health === 'atRisk')
  const budget = active.reduce((sum, p) => sum + p.budget, 0)
  const forecast = active.reduce((sum, p) => sum + p.metrics.estimateAtCompletion, 0)
  const sorted = [...data].sort((a, b) => Number(a.status !== 'active') - Number(b.status !== 'active') || urgency[a.metrics.health] - urgency[b.metrics.health])

  return (
    <>
      <header className="page-head">
        <h1>Proyectos</h1>
        {allowed('manageProjects') && <button className="primary" onClick={() => setCreating(true)}><Plus size={16} /> Nuevo proyecto</button>}
      </header>
      {data.length === 0 ? (
        <div className="state"><p>Todavía no hay proyectos.</p>{allowed('manageProjects') && <button className="primary" onClick={() => setCreating(true)}>Crear el primero</button>}</div>
      ) : (
        <>
          <dl className="figures">
            <div><dt>Necesitan atención</dt><dd>{attention.length} de {active.length}</dd></div>
            <div><dt>Presupuesto aprobado</dt><dd>{soles(budget)}</dd></div>
            <div><dt>Costo previsto al terminar</dt><dd>{soles(forecast)}</dd></div>
            <div><dt>Diferencia</dt><dd className={forecast > budget * 1.01 ? 'bad' : ''}>{difference(forecast - budget)}</dd></div>
          </dl>
          <div className="table-scroll">
            <table className="projects">
              <thead><tr><th>Proyecto</th><th>Estado</th><th>Avance</th><th className="num" title="Valor de lo hecho entre lo gastado. Bajo 1, cuesta más de lo planeado.">Costo (CPI)</th><th className="num" title="Lo hecho entre lo que debería estar hecho. Bajo 1, va atrasado.">Plazo (SPI)</th><th className="num">Al terminar</th><th className="num">Atrasadas</th><th>Entrega</th><th><span className="hidden">Jefe</span></th></tr></thead>
              <tbody>
                {sorted.map((p) => (
                  <tr key={p.id} onClick={() => navigate(`/proyectos/${p.id}`)}>
                    <td><Link to={`/proyectos/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.name}</Link><small>{p.code}</small></td>
                    <td>{p.status === 'active' ? <HealthBadge health={p.metrics.health} /> : PROJECT_STATUS[p.status]}</td>
                    <td><span className="with-bar"><Progress value={p.metrics.progress} label="Avance" />{percent(p.metrics.progress)}</span></td>
                    <td className="num">{index(p.metrics.cpi)}</td>
                    <td className="num">{index(p.metrics.spi)}</td>
                    <td className="num">{difference(p.metrics.estimateAtCompletion - p.budget)}</td>
                    <td className="num">{p.overdueTasks || '–'}</td>
                    <td>{shortDate(p.endDate)}</td>
                    <td><Avatar name={nameOf(p.managerId)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {creating && (
        <ProjectForm title="Nuevo proyecto" action="Crear proyecto" onClose={() => setCreating(false)} onSubmit={async (values) => {
          const { id } = await api<{ id: string }>('POST', '/projects', values)
          navigate(`/proyectos/${id}`)
        }} />
      )}
    </>
  )
}

export function ProjectForm({ title, action, project, onClose, onSubmit }: { title: string; action: string; project?: Project; onClose: () => void; onSubmit: (values: object) => Promise<unknown> }) {
  const { members, me } = useSession()
  return (
    <FormDialog title={title} action={action} onClose={onClose} onSubmit={(v) => onSubmit({ ...v, budget: Number(v.budget), managerId: v.managerId || null })}>
      <div className="grid">
        <Field label="Nombre" wide><input name="name" defaultValue={project?.name} required maxLength={120} autoFocus /></Field>
        <Field label="Código"><input name="code" defaultValue={project?.code} required maxLength={8} pattern="[A-Za-z][A-Za-z0-9]{1,7}" title="De 2 a 8 letras o números" /></Field>
        <Field label="Presupuesto (S/)"><input name="budget" type="number" min="0" step="0.01" defaultValue={project?.budget} required /></Field>
        <Field label="Inicio"><input name="startDate" type="date" defaultValue={project?.startDate ?? today()} required /></Field>
        <Field label="Entrega"><input name="endDate" type="date" defaultValue={project?.endDate ?? addDays(today(), 90)} required /></Field>
        <Field label="Jefe de proyecto"><select name="managerId" defaultValue={project ? (project.managerId ?? '') : me.id}><option value="">Sin asignar</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field label="Estado"><select name="status" defaultValue={project?.status ?? 'active'}>{options(PROJECT_STATUS)}</select></Field>
        <Field label="Descripción" wide><textarea name="description" rows={3} defaultValue={project?.description} maxLength={2000} /></Field>
      </div>
    </FormDialog>
  )
}

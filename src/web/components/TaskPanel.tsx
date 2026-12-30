import { X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { addDays, today } from '../../domain/dates'
import type { Task } from '../../domain/types'
import { api, useData } from '../api'
import { dateTime, PRIORITY, STATUS } from '../format'
import { useSession } from '../session'
import { Avatar, ConfirmButton, Dialog, ErrorNote, Field, FormDialog, options, useAction } from './ui'

type Values = Record<string, string>
const toInput = (v: Values) => ({ ...v, assigneeId: v.assigneeId || null, plannedCost: Number(v.plannedCost), ...(v.progress !== undefined && { progress: Number(v.progress) }) })

function Fields({ task }: { task?: Task }) {
  const { members } = useSession()
  return (
    <>
      <Field label="Responsable"><select name="assigneeId" defaultValue={task?.assigneeId ?? ''}><option value="">Sin asignar</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
      <Field label="Prioridad"><select name="priority" defaultValue={task?.priority ?? 'medium'}>{options(PRIORITY)}</select></Field>
      <Field label="Inicio"><input name="startDate" type="date" defaultValue={task?.startDate ?? today()} required /></Field>
      <Field label="Entrega"><input name="dueDate" type="date" defaultValue={task?.dueDate ?? addDays(today(), 7)} required /></Field>
      <Field label="Costo planeado (S/)"><input name="plannedCost" type="number" min="0" step="0.01" defaultValue={task?.plannedCost ?? 0} required /></Field>
    </>
  )
}

export const NewTask = ({ projectId, onClose, onCreated }: { projectId: string; onClose: () => void; onCreated: () => Promise<void> }) => (
  <FormDialog title="Nueva tarea" action="Crear tarea" onClose={onClose} onSubmit={async (v) => { await api('POST', `/projects/${projectId}/tasks`, toInput(v)); await onCreated() }}>
    <div className="grid">
      <Field label="Título" wide><input name="title" required maxLength={160} autoFocus /></Field>
      <Fields />
      <Field label="Descripción" wide><textarea name="description" rows={3} maxLength={8000} /></Field>
    </div>
  </FormDialog>
)

export function TaskPanel({ task, code, tasks, reload, onClose }: { task: Task; code: string; tasks: Task[]; reload: () => Promise<void>; onClose: () => void }) {
  const { allowed } = useSession()
  const editable = allowed('editTasks')
  const save = useAction()
  const links = useAction()
  const [saved, setSaved] = useState(false)
  const waitingFor = tasks.filter((t) => task.dependsOn.includes(t.id))
  const available = tasks.filter((t) => t.id !== task.id && !task.dependsOn.includes(t.id))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Values
    if (await save.run(() => api('PATCH', `/tasks/${task.id}`, { ...toInput(values), version: task.version }))) { setSaved(true); await reload(); onClose() }
  }
  return (
    <Dialog side title={`${code}-${task.number}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <fieldset disabled={!editable || saved} className="grid">
          <Field label="Título" wide><input name="title" defaultValue={task.title} required maxLength={160} /></Field>
          <Field label="Estado"><select name="status" defaultValue={task.status}>{options(STATUS)}</select></Field>
          <Field label="Avance (%)"><input name="progress" type="number" min="0" max="100" step="5" defaultValue={task.progress} required /></Field>
          <Fields task={task} />
          <Field label="Descripción" wide><textarea name="description" rows={4} defaultValue={task.description} maxLength={8000} /></Field>
        </fieldset>
        <ErrorNote>{save.error}</ErrorNote>
        {editable && (
          <div className="actions">
            <ConfirmButton confirm="Sí, eliminar" onConfirm={() => save.run(async () => { await api('DELETE', `/tasks/${task.id}`); onClose(); await reload() })}>Eliminar</ConfirmButton>
            <button className="primary" disabled={save.busy}>Guardar</button>
          </div>
        )}
      </form>
      <section className="panel-section">
        <h3>Espera a</h3>
        <ul className="links">
          {waitingFor.map((t) => (
            <li key={t.id}><span>{code}-{t.number} {t.title}</span><em>{STATUS[t.status]}</em>
              {editable && <button className="icon" aria-label={`Quitar ${t.title}`} onClick={() => links.run(async () => { await api('DELETE', `/tasks/${task.id}/dependencies/${t.id}`); await reload() })}><X size={14} /></button>}</li>
          ))}
        </ul>
        {waitingFor.length === 0 && <p className="empty">No depende de otra tarea.</p>}
        {editable && available.length > 0 && (
          <select aria-label="Agregar una tarea que debe terminar antes" value="" onChange={(e) => { const id = e.target.value; void links.run(async () => { await api('POST', `/tasks/${task.id}/dependencies`, { dependsOnId: id }); await reload() }) }}>
            <option value="">Agregar tarea previa…</option>
            {available.map((t) => <option key={t.id} value={t.id}>{code}-{t.number} {t.title}</option>)}
          </select>
        )}
        <ErrorNote>{links.error}</ErrorNote>
      </section>
      <Comments taskId={task.id} onChange={reload} />
    </Dialog>
  )
}

function Comments({ taskId, onChange }: { taskId: string; onChange: () => Promise<void> }) {
  const { allowed } = useSession()
  const { data, error, reload } = useData<{ id: string; userName: string | null; body: string; createdAt: string }[]>(`/tasks/${taskId}/comments`)
  const [text, setText] = useState('')
  const action = useAction()
  return (
    <section className="panel-section">
      <h3>Comentarios</h3>
      <ErrorNote>{error}</ErrorNote>
      <ul className="comments">
        {data?.map((c) => <li key={c.id}><Avatar name={c.userName ?? undefined} /><div><p><strong>{c.userName ?? 'Alguien que ya no está'}</strong> <time>{dateTime(c.createdAt)}</time></p><p>{c.body}</p></div></li>)}
      </ul>
      {data?.length === 0 && <p className="empty">Sin comentarios.</p>}
      {allowed('comment') && (
        <form className="comment-form" onSubmit={(e) => { e.preventDefault(); void action.run(async () => { await api('POST', `/tasks/${taskId}/comments`, { body: text }); setText(''); await Promise.all([reload(), onChange()]) }) }}>
          <textarea aria-label="Comentario" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe un comentario" maxLength={4000} required />
          <button disabled={action.busy}>Comentar</button>
        </form>
      )}
      <ErrorNote>{action.error}</ErrorNote>
    </section>
  )
}

import { CalendarDays, Link2, MessageSquare } from 'lucide-react'
import { useEffect, useState, type DragEvent } from 'react'
import { today } from '../../domain/dates'
import { TASK_STATUSES, type Task, type TaskStatus } from '../../domain/types'
import { api } from '../api'
import { shortDate, STATUS } from '../format'
import { useSession } from '../session'
import { Avatar, ErrorNote } from './ui'

export function Board({ code, tasks, onOpen, reload }: { code: string; tasks: Task[]; onOpen: (task: Task) => void; reload: () => Promise<void> }) {
  const { allowed, nameOf } = useSession()
  const [shown, setShown] = useState(tasks)
  const [dragged, setDragged] = useState<string | null>(null)
  const [target, setTarget] = useState<{ status: TaskStatus; before?: string } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => setShown(tasks), [tasks])
  const column = (status: TaskStatus) => shown.filter((t) => t.status === status).sort((a, b) => a.position - b.position)

  async function drop(event: DragEvent, status: TaskStatus, before?: string) {
    event.preventDefault()
    event.stopPropagation()
    const task = shown.find((t) => t.id === dragged)
    setDragged(null)
    setTarget(null)
    if (!task || before === task.id) return
    const rest = column(status).filter((t) => t.id !== task.id)
    const at = before ? rest.findIndex((t) => t.id === before) : rest.length
    const low = rest[at - 1]?.position ?? (rest[at]?.position ?? 1000) - 1000
    const high = rest[at]?.position ?? low + 1000
    const position = (low + high) / 2
    setError('')
    setShown(shown.map((t) => (t.id === task.id ? { ...t, status, position } : t)))
    try {
      await api('PATCH', `/tasks/${task.id}`, { version: task.version, status, position })
    } catch (reason) {
      setError((reason as Error).message)
      setShown(tasks)
    }
    await reload()
  }

  return (
    <>
      <ErrorNote>{error}</ErrorNote>
      <div className="board">
        {TASK_STATUSES.map((status) => {
          const list = column(status)
          return (
            <section key={status} aria-label={STATUS[status]} className={target?.status === status ? 'column over' : 'column'}
              onDragOver={(e) => { if (dragged) { e.preventDefault(); setTarget({ status }) } }} onDrop={(e) => drop(e, status)}>
              <h2>{STATUS[status]} <span>{list.length}</span></h2>
              <ul>
                {list.map((task) => {
                  const late = task.status !== 'done' && task.dueDate < today()
                  return (
                    <li key={task.id} draggable={allowed('editTasks')} className={[dragged === task.id && 'dragging', target?.before === task.id && 'before'].filter(Boolean).join(' ')}
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', task.id); setDragged(task.id) }}
                      onDragEnd={() => { setDragged(null); setTarget(null) }}
                      onDragOver={(e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); setTarget({ status, before: task.id }) } }}
                      onDrop={(e) => drop(e, status, task.id)}>
                      <button className="card" onClick={() => onOpen(task)}>
                        <span className="card-top"><span>{code}-{task.number}</span>{task.priority === 'high' && <span className="high">Alta</span>}</span>
                        <span className="card-title">{task.title}</span>
                        <span className="card-foot">
                          <span className={late ? 'late' : ''}><CalendarDays size={13} /> {shortDate(task.dueDate)}</span>
                          {task.dependsOn.length > 0 && <span title="Espera a otras tareas"><Link2 size={13} /> {task.dependsOn.length}</span>}
                          {task.commentCount > 0 && <span title="Comentarios"><MessageSquare size={13} /> {task.commentCount}</span>}
                          <Avatar name={nameOf(task.assigneeId)} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {list.length === 0 && <p className="empty">Sin tareas</p>}
            </section>
          )
        })}
      </div>
    </>
  )
}

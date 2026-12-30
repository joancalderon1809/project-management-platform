import { useEffect, useRef } from 'react'
import { fromDay, today, toDay } from '../../domain/dates'
import type { Task } from '../../domain/types'
import { longDate, shortDate } from '../format'
import type { PlannedTask } from '../pages/Project'

const ROW = 38
const HEAD = 34
const DAY = 11
const month = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function Gantt({ tasks, onOpen }: { tasks: PlannedTask[]; onOpen: (task: Task) => void }) {
  const scroller = useRef<HTMLDivElement>(null)
  const sorted = [...tasks].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.number - b.number)
  const first = Math.min(...tasks.map((t) => toDay(t.startDate)), toDay(today())) - 4
  const last = Math.max(...tasks.map((t) => toDay(t.dueDate)), toDay(today())) + 14
  const x = (day: number) => (day - first) * DAY
  const now = x(toDay(today())) + DAY / 2
  useEffect(() => { if (scroller.current) scroller.current.scrollLeft = now - scroller.current.clientWidth / 2 }, [now])
  if (!tasks.length) return <p className="empty">Crea la primera tarea para ver el cronograma.</p>

  const months: number[] = []
  for (let day = first; day <= last; day++) if (fromDay(day).endsWith('-01') || day === first) months.push(day)
  const row = new Map(sorted.map((t, i) => [t.id, i]))
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const height = HEAD + sorted.length * ROW
  const conflicts = sorted.filter((t) => t.dateConflict)

  return (
    <>
      <p className="legend"><span className="key critical" /> Ruta crítica: si una de estas tareas se atrasa, se atrasa el proyecto. <span className="key slack" /> Las demás tienen días de margen.</p>
      {conflicts.length > 0 && <p className="warning">Estas tareas empiezan antes de que termine lo que esperan: {conflicts.map((t) => t.title).join(', ')}.</p>}
      <div className="gantt">
        <ul style={{ paddingTop: HEAD }}>
          {sorted.map((t) => <li key={t.id} style={{ height: ROW }}><button onClick={() => onOpen(t)} title={t.title}>{t.title}</button></li>)}
        </ul>
        <div className="gantt-scroll" ref={scroller} tabIndex={0} aria-label="Cronograma">
          <svg width={x(last)} height={height}>
            <defs><marker id="arrow" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6z" className="arrow" /></marker></defs>
            {months.map((day, i) => (
              <g key={day}>
                <line x1={x(day)} x2={x(day)} y1="0" y2={height} className="month" />
                {((months[i + 1] ?? last) - day) * DAY > 90 && <text x={x(day) + 8} y="20">{month.format(new Date(`${fromDay(day)}T00:00:00Z`))}</text>}
              </g>
            ))}
            {sorted.map((_, i) => <line key={i} x1="0" x2={x(last)} y1={HEAD + i * ROW} y2={HEAD + i * ROW} className="row" />)}
            <line x1={now} x2={now} y1={HEAD - 8} y2={height} className="today" />
            {sorted.flatMap((t) => t.dependsOn.map((id) => {
              const from = byId.get(id)
              if (!from) return null
              const x1 = x(toDay(from.dueDate) + 1), x2 = x(toDay(t.startDate))
              const y1 = HEAD + row.get(id)! * ROW + ROW / 2, y2 = HEAD + row.get(t.id)! * ROW + ROW / 2
              const bend = x1 + 5
              return <path key={id + t.id} d={x2 >= x1 + 10 ? `M${x1} ${y1}H${bend}V${y2}H${x2}` : `M${x1} ${y1}H${bend}V${y2 - ROW / 2}H${x2 - 8}V${y2}H${x2}`} className="link" markerEnd="url(#arrow)" />
            }))}
            {sorted.map((t, i) => {
              const width = (toDay(t.dueDate) - toDay(t.startDate) + 1) * DAY
              const critical = t.float <= 0 && t.status !== 'done'
              return (
                <g key={t.id} transform={`translate(${x(toDay(t.startDate))} ${HEAD + i * ROW + 9})`} className={critical ? 'bar critical' : 'bar'} onClick={() => onOpen(t)}>
                  <title>{`${t.title}\n${longDate(t.startDate)} a ${longDate(t.dueDate)}, ${t.progress}%\n${t.float > 0 ? `${t.float} días de margen` : 'Sin margen'}`}</title>
                  <rect width={width} height={ROW - 18} rx="5" className="track" />
                  {t.progress > 0 && <rect width={(width * t.progress) / 100} height={ROW - 18} rx="5" className="done" />}
                  <text x={width + 8} y="14">{t.status === 'done' ? 'Terminado' : shortDate(t.dueDate)}</text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </>
  )
}

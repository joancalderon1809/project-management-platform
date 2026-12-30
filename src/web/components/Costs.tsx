import { Download, Plus } from 'lucide-react'
import { useState } from 'react'
import { fromDay, today, toDay } from '../../domain/dates'
import { plannedShare } from '../../domain/earned-value'
import type { Expense } from '../../domain/types'
import { api } from '../api'
import { CATEGORY, difference, index, longDate, shortDate, soles, solesExact } from '../format'
import type { ProjectDetail } from '../pages/Project'
import { useSession } from '../session'
import { ConfirmButton, ErrorNote, Field, FormDialog, options, useAction } from './ui'

export function Costs({ detail, reload }: { detail: ProjectDetail; reload: () => Promise<void> }) {
  const { allowed } = useSession()
  const { project, metrics, expenses } = detail
  const [adding, setAdding] = useState(false)
  const { error, run } = useAction()
  const gap = metrics.estimateAtCompletion - project.budget
  return (
    <>
      <dl className="figures">
        <div><dt>Presupuesto</dt><dd>{soles(project.budget)}</dd></div>
        <div><dt>Gastado</dt><dd>{soles(metrics.spent)}</dd></div>
        <div><dt>Valor del trabajo hecho</dt><dd>{soles(metrics.earned)}</dd></div>
        <div><dt>Costo previsto al terminar</dt><dd className={gap > project.budget * 0.05 ? 'bad' : ''}>{soles(metrics.estimateAtCompletion)}<small>{difference(gap)}</small></dd></div>
      </dl>
      <p className="reading">{reading(metrics.cpi, metrics.spi)}</p>
      <CostChart detail={detail} />
      <section className="block">
        <header><h2>Gastos</h2>
          <div className="head-actions">
            {expenses.length > 0 && <button onClick={() => downloadCsv(project.code, expenses)}><Download size={15} /> Descargar</button>}
            {allowed('manageProjects') && <button onClick={() => setAdding(true)}><Plus size={15} /> Registrar gasto</button>}
          </div>
        </header>
        <ErrorNote>{error}</ErrorNote>
        {expenses.length === 0 ? <p className="empty">Todavía no hay gastos registrados.</p> : (
          <div className="table-scroll"><table>
            <thead><tr><th>Fecha</th><th>Descripción</th><th>Tipo</th><th className="num">Monto</th>{allowed('manageProjects') && <th />}</tr></thead>
            <tbody>{expenses.map((e) => (
              <tr key={e.id}><td>{longDate(e.spentOn)}</td><td>{e.description}</td><td>{CATEGORY[e.category]}</td><td className="num">{solesExact(e.amount)}</td>
                {allowed('manageProjects') && <td className="num"><ConfirmButton confirm="Confirmar" onConfirm={() => run(async () => { await api('DELETE', `/projects/${project.id}/expenses/${e.id}`); await reload() })}>Eliminar</ConfirmButton></td>}</tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      {adding && (
        <FormDialog title="Registrar gasto" action="Registrar" onClose={() => setAdding(false)} onSubmit={async (v) => { await api('POST', `/projects/${project.id}/expenses`, { ...v, amount: Number(v.amount) }); await reload() }}>
          <div className="grid">
            <Field label="Descripción" wide><input name="description" required maxLength={160} autoFocus /></Field>
            <Field label="Monto (S/)"><input name="amount" type="number" min="0.01" step="0.01" required /></Field>
            <Field label="Fecha"><input name="spentOn" type="date" defaultValue={today()} required /></Field>
            <Field label="Tipo"><select name="category">{options(CATEGORY)}</select></Field>
          </div>
        </FormDialog>
      )}
    </>
  )
}

function reading(cpi: number | null, spi: number | null) {
  const cost = cpi === null ? 'Aún no hay gastos para medir el costo.' : cpi < 0.98 ? `Cada sol gastado rinde ${cpi.toFixed(2)} soles de trabajo (CPI ${index(cpi)}).` : `El costo va según lo planeado (CPI ${index(cpi)}).`
  const time = spi === null ? 'El plan todavía no empieza.' : spi < 0.98 ? `Se hizo el ${Math.round(spi * 100)}% de lo que debería estar hecho a hoy (SPI ${index(spi)}).` : `El avance va al día (SPI ${index(spi)}).`
  return `${cost} ${time}`
}

function CostChart({ detail: { project, tasks, expenses, metrics } }: { detail: ProjectDetail }) {
  if (!tasks.some((t) => t.plannedCost > 0)) return null
  const W = 820, H = 260, L = 64, R = 92, T = 16, B = 28
  const start = Math.min(toDay(project.startDate), ...tasks.map((t) => toDay(t.startDate)), ...expenses.map((e) => toDay(e.spentOn)))
  const end = Math.max(toDay(project.endDate), ...tasks.map((t) => toDay(t.dueDate)))
  const now = Math.min(end, Math.max(start, toDay(today())))
  const top = Math.max(project.budget, metrics.spent, ...[tasks.reduce((s, t) => s + t.plannedCost, 0)]) * 1.05
  const x = (d: number) => L + ((d - start) / (end - start || 1)) * (W - L - R)
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const line = (from: number, to: number, value: (date: string) => number) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)} ${y(value(fromDay(from + i))).toFixed(1)}`).join('')
  const planned = (date: string) => tasks.reduce((s, t) => s + t.plannedCost * plannedShare(t, date), 0)
  const spent = (date: string) => expenses.filter((e) => e.spentOn <= date).reduce((s, e) => s + e.amount, 0)
  const step = [5000, 10000, 20000, 25000, 50000, 100000, 250000, 500000, 1e6, 5e6, 1e7].find((s) => top / s <= 5) ?? top / 4
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)
  // Keep the labels apart when the two values are close.
  const labels = [{ text: 'Hecho', value: metrics.earned, className: 'earned' }, { text: 'Gastado', value: metrics.spent, className: 'spent' }].sort((a, b) => b.value - a.value)
  const upper = y(labels[0].value), lower = Math.max(y(labels[1].value), upper + 16)
  return (
    <figure className="chart">
      <figcaption>Costo planeado y gasto acumulado</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`A hoy: planeado ${soles(metrics.planned)}, hecho ${soles(metrics.earned)}, gastado ${soles(metrics.spent)}.`}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid-line" /><text x={L - 10} y={y(v) + 4} textAnchor="end">{v >= 1000 ? `${v / 1000} mil` : v}</text></g>)}
        <line x1={x(now)} x2={x(now)} y1={T} y2={H - B} className="today" />
        <path d={line(start, end, planned)} className="planned" />
        <path d={line(start, now, spent)} className="spent" />
        <circle cx={x(now)} cy={y(metrics.earned)} r="5" className="earned" />
        <text x={W - R + 8} y={y(planned(fromDay(end))) + 4}>Planeado</text>
        {labels.map((l, i) => <text key={l.text} x={x(now) + 10} y={(i ? lower : upper) + 4} className={l.className}>{l.text}</text>)}
        <text x={L} y={H - 8}>{shortDate(fromDay(start))}</text><text x={x(now)} y={H - 8} textAnchor="middle">Hoy</text><text x={W - R} y={H - 8} textAnchor="end">{shortDate(fromDay(end))}</text>
      </svg>
    </figure>
  )
}

function downloadCsv(code: string, expenses: Expense[]) {
  // A leading apostrophe stops spreadsheets from running text that looks like a formula.
  const cell = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`
  const rows = expenses.map((e) => [e.spentOn, cell(e.description), cell(CATEGORY[e.category]), e.amount.toFixed(2)].join(','))
  const url = URL.createObjectURL(new Blob([`\ufeffFecha,Descripción,Tipo,Monto\n${rows.join('\n')}`], { type: 'text/csv' }))
  Object.assign(document.createElement('a'), { href: url, download: `gastos-${code}.csv` }).click()
  URL.revokeObjectURL(url)
}

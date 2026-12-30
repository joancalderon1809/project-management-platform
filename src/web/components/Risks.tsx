import { Plus } from 'lucide-react'
import { useState } from 'react'
import type { Risk } from '../../domain/types'
import { api } from '../api'
import { useSession } from '../session'
import { Avatar, ErrorNote, Field, FormDialog, useAction } from './ui'

const LEVELS = ['Muy bajo', 'Bajo', 'Medio', 'Alto', 'Muy alto']
const levelOf = (score: number) => (score >= 15 ? 'critical' : score >= 8 ? 'medium' : 'low')

export function Risks({ projectId, risks, reload }: { projectId: string; risks: Risk[]; reload: () => Promise<void> }) {
  const { allowed, members, nameOf } = useSession()
  const [editing, setEditing] = useState<Risk | 'new' | null>(null)
  const { error, run } = useAction()
  const open = risks.filter((r) => r.status === 'open')
  const path = `/projects/${projectId}/risks`
  const current = editing === 'new' ? undefined : (editing ?? undefined)
  return (
    <div className="risks">
      <figure className="matrix">
        <figcaption>Riesgos abiertos</figcaption>
        <div className="matrix-grid" role="img" aria-label={open.map((r) => `${r.title}: probabilidad ${r.probability}, impacto ${r.impact}`).join('. ')}>
          {[5, 4, 3, 2, 1].flatMap((probability) => [1, 2, 3, 4, 5].map((impact) => {
            const count = open.filter((r) => r.probability === probability && r.impact === impact).length
            return <span key={`${probability}${impact}`} className={levelOf(probability * impact)}>{count || ''}</span>
          }))}
        </div>
        <span className="axis-y">Probabilidad</span><span className="axis-x">Impacto</span>
      </figure>
      <section className="block">
        <header><h2>{open.length === 1 ? '1 riesgo abierto' : `${open.length} riesgos abiertos`}</h2>{allowed('manageProjects') && <button onClick={() => setEditing('new')}><Plus size={15} /> Anotar riesgo</button>}</header>
        <ErrorNote>{error}</ErrorNote>
        <ul className="risk-list">
          {risks.map((r) => (
            <li key={r.id} className={r.status}>
              <span className={`score ${levelOf(r.probability * r.impact)}`} title="Probabilidad por impacto">{r.probability * r.impact}</span>
              <div><strong>{r.title}</strong>{r.response && <p>{r.response}</p>}</div>
              <Avatar name={nameOf(r.ownerId)} />
              {allowed('manageProjects') && <div className="row-actions"><button onClick={() => setEditing(r)}>Editar</button><button onClick={() => run(async () => { await api('PATCH', `${path}/${r.id}`, { status: r.status === 'open' ? 'closed' : 'open' }); await reload() })}>{r.status === 'open' ? 'Cerrar' : 'Reabrir'}</button></div>}
            </li>
          ))}
        </ul>
        {risks.length === 0 && <p className="empty">Todavía no hay riesgos anotados.</p>}
      </section>
      {editing && (
        <FormDialog title={current ? 'Editar riesgo' : 'Anotar riesgo'} action="Guardar" onClose={() => setEditing(null)} onSubmit={async (v) => {
          await api(current ? 'PATCH' : 'POST', current ? `${path}/${current.id}` : path, { ...v, probability: Number(v.probability), impact: Number(v.impact), ownerId: v.ownerId || null })
          await reload()
        }}>
          <div className="grid">
            <Field label="¿Qué podría pasar?" wide><input name="title" defaultValue={current?.title} required maxLength={160} autoFocus /></Field>
            {(['probability', 'impact'] as const).map((key) => <Field key={key} label={key === 'impact' ? 'Impacto' : 'Probabilidad'}><select name={key} defaultValue={current?.[key] ?? 3}>{LEVELS.map((label, i) => <option key={i} value={i + 1}>{i + 1}. {label}</option>)}</select></Field>)}
            <Field label="¿Qué haremos?" wide><textarea name="response" rows={3} defaultValue={current?.response} maxLength={2000} /></Field>
            <Field label="Responsable"><select name="ownerId" defaultValue={current?.ownerId ?? ''}><option value="">Sin asignar</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
          </div>
        </FormDialog>
      )}
    </div>
  )
}

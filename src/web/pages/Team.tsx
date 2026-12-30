import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import type { Activity } from '../../domain/types'
import { api, IN_BROWSER, useData } from '../api'
import { ActivityList, Avatar, ConfirmButton, Dialog, ErrorNote, Field, FormDialog, options, useAction } from '../components/ui'
import { ROLE } from '../format'
import { useSession } from '../session'

export function Team() {
  const { members, me, allowed, reload } = useSession()
  const activity = useData<Activity[]>('/activity')
  const [inviting, setInviting] = useState(false)
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const { error, run } = useAction()
  const manage = allowed('manageTeam')
  const change = (work: Promise<unknown>) => run(async () => { try { await work } finally { await Promise.all([reload(), activity.reload()]) } })
  return (
    <>
      <header className="page-head"><h1>Equipo</h1>{manage && <button className="primary" onClick={() => setInviting(true)}><UserPlus size={16} /> Invitar</button>}</header>
      <ErrorNote>{error}</ErrorNote>
      <ul className="members">
        {members.map((m) => (
          <li key={m.id}><Avatar name={m.name} /><div className="grow"><strong>{m.name}{m.id === me.id && ' (tú)'}</strong><small>{m.email}</small></div>
            {manage ? <select key={m.role} aria-label={`Rol de ${m.name}`} defaultValue={m.role} onChange={(e) => change(api('PATCH', `/members/${m.id}`, { role: e.target.value }))}>{options(ROLE)}</select> : <span>{ROLE[m.role]}</span>}
            {manage && m.id !== me.id && <ConfirmButton confirm="Confirmar" onConfirm={() => change(api('DELETE', `/members/${m.id}`))}>Quitar</ConfirmButton>}
          </li>
        ))}
      </ul>
      <section className="block"><h2>Actividad reciente</h2>{activity.data && <ActivityList items={activity.data} />}</section>
      {inviting && (
        <FormDialog title="Invitar al equipo" action="Crear invitación" onClose={() => setInviting(false)} onSubmit={async (v) => {
          const { token } = await api<{ token: string }>('POST', '/invitations', v)
          setCopied(false)
          setLink(`${location.href.split(IN_BROWSER ? '#' : '/equipo')[0]}${IN_BROWSER ? '#' : ''}/invitacion/${token}`)
          await activity.reload()
        }}>
          <Field label="Correo"><input name="email" type="email" required autoFocus /></Field>
          <Field label="Rol"><select name="role" defaultValue="member">{options(ROLE)}</select></Field>
        </FormDialog>
      )}
      {link && (
        <Dialog title="Invitación lista" onClose={() => setLink('')}>
          <p>Envía este enlace a la persona. Sirve una vez y vence en 7 días.</p>
          <div className="copy"><input readOnly value={link} aria-label="Enlace de invitación" onFocus={(e) => e.target.select()} /><button className="primary" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true) }}>{copied ? 'Copiado' : 'Copiar'}</button></div>
        </Dialog>
      )}
    </>
  )
}

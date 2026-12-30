import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, IN_BROWSER, setToken } from '../api'
import { ErrorNote, Field, useAction } from '../components/ui'

const SAMPLE = { email: 'lucia@ejemplo.pe', password: 'proyectos-2026' }

export function Access({ mode }: { mode: 'login' | 'register' | 'invite' }) {
  const { token } = useParams()
  const navigate = useNavigate()
  const { busy, error, run } = useAction()
  const [sampleBusy, setSampleBusy] = useState(false)
  const enter = (path: string, values: unknown) =>
    run(async () => {
      const session = await api<{ token: string }>('POST', path, values)
      setToken(session.token)
      navigate('/')
    })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    void enter({ login: '/auth/login', register: '/auth/register', invite: '/auth/accept-invite' }[mode], mode === 'invite' ? { ...values, token } : values)
  }
  return (
    <main className="access">
      <div className="access-form">
        <p className="brand"><Mark /> Gestión de proyectos</p>
        <h1>{{ login: 'Entra a tu equipo', register: 'Crea tu equipo', invite: 'Únete al equipo' }[mode]}</h1>
        <form className="form" onSubmit={submit}>
          {mode !== 'login' && <Field label="Tu nombre"><input name="name" autoComplete="name" required maxLength={80} /></Field>}
          {mode === 'register' && <Field label="Nombre del equipo"><input name="organization" autoComplete="organization" required maxLength={80} /></Field>}
          {mode !== 'invite' && <Field label="Correo"><input name="email" type="email" autoComplete="username" required /></Field>}
          <Field label={mode === 'login' ? 'Contraseña' : 'Contraseña, 10 caracteres o más'}>
            <input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? undefined : 10} required />
          </Field>
          <ErrorNote>{error}</ErrorNote>
          <button className="primary" disabled={busy}>{{ login: 'Entrar', register: 'Crear equipo', invite: 'Unirme' }[mode]}</button>
        </form>
        <p className="switch">
          {mode === 'login' ? <>¿Primera vez? <Link to="/registro">Crea tu equipo</Link></> : <>¿Ya tienes cuenta? <Link to="/entrar">Entra</Link></>}
        </p>
        {IN_BROWSER && mode !== 'invite' && (
          <div className="sample">
            <button type="button" disabled={busy || sampleBusy} onClick={async () => { setSampleBusy(true); await enter('/auth/login', SAMPLE); setSampleBusy(false) }}>Ver con un equipo de ejemplo</button>
            <p>En esta versión, los datos se guardan solo en este navegador.</p>
          </div>
        )}
      </div>
      <div className="access-art" aria-hidden="true"><Plan /></div>
    </main>
  )
}

export const Mark = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect width="24" height="24" rx="6" fill="var(--accent)" /><path d="M6 8h7M9 12h9M7 16h6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>
)

/** A drawn schedule: the picture of what the product is for. */
function Plan() {
  const bars = [[0, 3, 1], [2, 3, 1], [4, 5, 0.75], [4, 3, 1], [8, 4, 0.35], [9, 4, 0], [12, 3, 0], [14, 2, 0]]
  return (
    <svg viewBox="0 0 640 520">
      {Array.from({ length: 17 }, (_, i) => <line key={i} x1={i * 40} x2={i * 40} y1="0" y2="520" className="plan-line" />)}
      {bars.map(([start, length, done], i) => (
        <g key={i} transform={`translate(${start * 40} ${48 + i * 56})`}>
          <rect width={length * 40} height="26" rx="6" className="plan-bar" />
          {done > 0 && <rect width={length * 40 * done} height="26" rx="6" className="plan-done" />}
        </g>
      ))}
      <line x1="370" x2="370" y1="0" y2="520" className="plan-today" />
    </svg>
  )
}

import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Health } from '../../domain/earned-value'
import type { Activity } from '../../domain/types'
import { ACTION, dateTime, HEALTH } from '../format'

export const options = <K extends string>(labels: Record<K, string>) =>
  Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label as string}</option>)

export const Field = ({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) => (
  <label className={wide ? 'field wide' : 'field'}><span>{label}</span>{children}</label>
)

export function Avatar({ name }: { name: string | undefined }) {
  if (!name) return <span className="avatar empty" title="Sin responsable" />
  const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
  const hue = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7)
  return <span className="avatar" style={{ '--hue': hue } as any} title={name} aria-label={name}>{initials}</span>
}

export const HealthBadge = ({ health }: { health: Health }) => <span className={`health ${health}`}>{HEALTH[health]}</span>

export const Progress = ({ value, label }: { value: number; label: string }) => (
  <span className="progress" role="img" aria-label={`${label}: ${Math.round(value * 100)}%`}><span style={{ width: `${value * 100}%` }} /></span>
)

/** Runs an action, blocks double clicks and keeps the error next to the button that caused it. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await work()
      return true
    } catch (reason) {
      setError((reason as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export const ErrorNote = ({ children }: { children?: string }) => (children ? <p className="error" role="alert">{children}</p> : null)

export function Dialog({ title, onClose, children, side }: { title: string; onClose: () => void; children: ReactNode; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} className={side ? 'side' : ''} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()}>
      <div className="dialog-body">
        <header><h2>{title}</h2><button type="button" className="icon" onClick={onClose} aria-label="Cerrar"><X size={18} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function FormDialog({ title, action, onClose, onSubmit, children }: { title: string; action: string; onClose: () => void; onSubmit: (values: Record<string, string>) => Promise<unknown>; children: ReactNode }) {
  const { busy, error, run } = useAction()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    if (await run(() => onSubmit(values))) onClose()
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {children}
        <ErrorNote>{error}</ErrorNote>
        <div className="actions"><button type="button" onClick={onClose}>Cancelar</button><button className="primary" disabled={busy}>{action}</button></div>
      </form>
    </Dialog>
  )
}

/** First click asks, second click acts. */
export function ConfirmButton({ children, confirm, onConfirm }: { children: ReactNode; confirm: string; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <button type="button" className={asking ? 'danger armed' : 'danger'} onBlur={() => setAsking(false)} onClick={() => (asking ? onConfirm() : setAsking(true))}>
      {asking ? confirm : children}
    </button>
  )
}

export const ActivityList = ({ items }: { items: Activity[] }) =>
  items.length ? (
    <ol className="activity">
      {items.map((item) => (
        <li key={item.id}>
          <Avatar name={item.userName ?? undefined} />
          <p><strong>{item.userName ?? 'Alguien que ya no está'}</strong> {ACTION[item.action] ?? item.action} <span>{item.detail}</span></p>
          <time dateTime={item.createdAt}>{dateTime(item.createdAt)}</time>
        </li>
      ))}
    </ol>
  ) : <p className="empty">Todavía no hay movimientos.</p>

export const PageState = ({ error, retry }: { error?: string; retry: () => void }) =>
  error ? <div className="state"><p>{error}</p><button onClick={retry}>Reintentar</button></div> : <div className="state" aria-busy="true"><p>Cargando…</p></div>

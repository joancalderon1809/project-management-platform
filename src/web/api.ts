import { useCallback, useEffect, useRef, useState } from 'react'

export const IN_BROWSER = import.meta.env.MODE === 'browser'
const TOKEN = 'pm.token'

type Send = (path: string, init: RequestInit) => Promise<Response>
let send: Send = (path, init) => fetch(path, init)

/** The browser edition sends requests to the same API running in this tab. */
export const useTransport = (transport: Send) => void (send = transport)

export const getToken = () => localStorage.getItem(TOKEN)
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN, token)
  else localStorage.removeItem(TOKEN)
  dispatchEvent(new Event('session'))
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await send(`/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken() ?? ''}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa tu internet y vuelve a intentar.')
  }
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (response.ok) return data
  if (response.status === 401 && getToken()) setToken(null)
  throw new ApiError(response.status, data?.error ?? 'Algo falló. Vuelve a intentar.')
}

export function useData<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path })
  const latest = useRef(0)
  const reload = useCallback(async () => {
    const request = ++latest.current
    try {
      const data = await api<T>('GET', path)
      if (request === latest.current) setState({ path, data })
    } catch (error) {
      if (request === latest.current) setState((old) => ({ path, data: old.path === path ? old.data : undefined, error: (error as Error).message }))
    }
  }, [path])
  useEffect(() => void reload(), [reload])
  return { data: state.path === path ? state.data : undefined, error: state.path === path ? state.error : undefined, reload }
}

import '@fontsource-variable/geist'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { IN_BROWSER } from './api'
import { App } from './App'
import './styles.css'

const root = createRoot(document.getElementById('root')!)

if (import.meta.env.MODE === 'browser' && IN_BROWSER) {
  root.render(<div className="state boot"><p>Preparando la base de datos…</p></div>)
  try {
    const { startBrowserServer } = await import('./browser-server')
    await startBrowserServer()
  } catch (error) {
    console.error(error)
    root.render(<div className="state boot"><p>Este navegador no pudo abrir la base de datos. Prueba en Chrome, Edge o Firefox, fuera del modo privado.</p></div>)
    throw error
  }
}
root.render(<StrictMode><App /></StrictMode>)

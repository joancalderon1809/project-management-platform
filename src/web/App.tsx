import { FolderKanban, ListTodo, LogOut, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom'
import type { Member } from '../domain/types'
import { api, getToken, IN_BROWSER, setToken, useData } from './api'
import { Avatar, PageState } from './components/ui'
import { ROLE } from './format'
import { Access, Mark } from './pages/Access'
import { MyTasks } from './pages/MyTasks'
import { Portfolio } from './pages/Portfolio'
import { Project } from './pages/Project'
import { Team } from './pages/Team'
import { SessionContext, type Me } from './session'

function Shell() {
  const me = useData<Me>('/me')
  const members = useData<Member[]>('/members')
  if (!me.data || !members.data) return <PageState error={me.error ?? members.error} retry={() => { void me.reload(); void members.reload() }} />
  const reload = async () => void (await Promise.all([me.reload(), members.reload()]))
  return (
    <SessionContext value={{ me: me.data, members: members.data, reload }}>
      <div className="shell">
        <aside>
          <p className="brand"><Mark /> <span>{me.data.organization}</span></p>
          <nav aria-label="Principal">
            <NavLink to="/" end className={({ isActive }) => (isActive || location.href.includes('/proyectos/') ? 'active' : '')}><FolderKanban size={17} /> Proyectos</NavLink>
            <NavLink to="/mis-tareas"><ListTodo size={17} /> Mis tareas</NavLink>
            <NavLink to="/equipo"><Users size={17} /> Equipo</NavLink>
          </nav>
          <div className="account"><Avatar name={me.data.name} /><div><strong>{me.data.name}</strong><small>{ROLE[me.data.role]}</small></div>
            <button className="icon" aria-label="Salir" title="Salir" onClick={() => { void api('POST', '/auth/logout').catch(() => {}).finally(() => setToken(null)) }}><LogOut size={16} /></button></div>
        </aside>
        <main><Outlet /></main>
      </div>
    </SessionContext>
  )
}

export function App() {
  const [signedIn, setSignedIn] = useState(Boolean(getToken()))
  useEffect(() => {
    const update = () => setSignedIn(Boolean(getToken()))
    addEventListener('session', update)
    addEventListener('storage', update)
    return () => { removeEventListener('session', update); removeEventListener('storage', update) }
  }, [])
  const Router = IN_BROWSER ? HashRouter : BrowserRouter
  return (
    <Router>
      <Routes>
        <Route path="/invitacion/:token" element={signedIn ? <Navigate to="/" replace /> : <Access key="invite" mode="invite" />} />
        {signedIn ? (
          <Route element={<Shell />}>
            <Route index element={<Portfolio />} />
            <Route path="/proyectos/:id/:tab?/:taskId?" element={<Project />} />
            <Route path="/mis-tareas" element={<MyTasks />} />
            <Route path="/equipo" element={<Team />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        ) : (
          <>
            <Route path="/registro" element={<Access key="register" mode="register" />} />
            <Route path="*" element={<Access key="login" mode="login" />} />
          </>
        )}
      </Routes>
    </Router>
  )
}

import { createContext, useContext } from 'react'
import { can, type Action } from '../domain/permissions'
import type { Member, Role } from '../domain/types'

export interface Me { id: string; name: string; email: string; role: Role; organization: string }
interface Session { me: Me; members: Member[]; reload: () => Promise<void> }

export const SessionContext = createContext<Session>(null as never)
export function useSession() {
  const session = useContext(SessionContext)
  return {
    ...session,
    allowed: (action: Action) => can(session.me.role, action),
    nameOf: (id: string | null) => session.members.find((m) => m.id === id)?.name,
  }
}

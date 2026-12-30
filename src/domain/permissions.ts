import type { Role } from './types'

export type Action = 'read' | 'comment' | 'editTasks' | 'manageProjects' | 'manageTeam'

const allowed: Record<Role, Action[]> = {
  viewer: ['read'],
  member: ['read', 'comment', 'editTasks'],
  manager: ['read', 'comment', 'editTasks', 'manageProjects'],
  admin: ['read', 'comment', 'editTasks', 'manageProjects', 'manageTeam'],
}

export const can = (role: Role, action: Action) => allowed[role].includes(action)

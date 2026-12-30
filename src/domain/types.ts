export const ROLES = ['admin', 'manager', 'member', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export const TASK_STATUSES = ['todo', 'doing', 'review', 'done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const PRIORITIES = ['low', 'medium', 'high'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PROJECT_STATUSES = ['active', 'paused', 'closed'] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export const EXPENSE_CATEGORIES = ['people', 'software', 'hardware', 'services', 'other'] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export interface Task {
  id: string
  number: number
  title: string
  description: string
  status: TaskStatus
  priority: Priority
  assigneeId: string | null
  startDate: string
  dueDate: string
  plannedCost: number
  progress: number
  position: number
  version: number
  dependsOn: string[]
  commentCount: number
}

export interface Expense {
  id: string
  description: string
  category: ExpenseCategory
  amount: number
  spentOn: string
}

export interface Risk {
  id: string
  title: string
  probability: number
  impact: number
  response: string
  ownerId: string | null
  status: 'open' | 'closed'
}

export interface Project {
  id: string
  code: string
  name: string
  description: string
  status: ProjectStatus
  managerId: string | null
  startDate: string
  endDate: string
  budget: number
}

export interface Member {
  id: string
  name: string
  email: string
  role: Role
}

export interface Activity {
  id: number
  userName: string | null
  projectCode: string | null
  action: string
  detail: string
  createdAt: string
}

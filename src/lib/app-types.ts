export type AppView = 'landing' | 'login' | 'register' | 'dashboard' | 'project' | 'skills' | 'activity' | 'app-settings'
export type SidebarNav = 'dashboard' | 'projects' | 'skills' | 'activity' | 'settings'

export interface NewProjectForm {
  name: string
  description: string
  mode: 'non-coder' | 'developer'
}
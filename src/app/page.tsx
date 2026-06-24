'use client'

import React, { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { useTheme } from 'next-themes'
import { useAuthStore } from '@/store/auth-store'
import { authApi } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { AppView, SidebarNav } from '@/lib/app-types'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { LandingPage } from '@/components/views/LandingPage'
import { LoginPage } from '@/components/auth/LoginPage'
import { RegisterPage } from '@/components/auth/RegisterPage'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { DashboardView } from '@/components/views/DashboardView'
import { ProjectDetailView } from '@/components/project/ProjectDetailView'
import { SkillsView } from '@/components/skills/SkillsView'
import { AgentRunsView } from '@/components/views/AgentRunsView'
import { AppSettingsView } from '@/components/views/AppSettingsView'
import { WorkspaceSelector } from '@/components/workspace/WorkspaceSelector'
import { WorkspaceSettings } from '@/components/workspace/WorkspaceSettings'
import { Menu, Globe } from 'lucide-react'

export default function Home() {
  const [view, setView] = useState<AppView>('landing')
  const [sidebarNav, setSidebarNav] = useState<SidebarNav>('dashboard')
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  const { isAuthenticated, isLoading, user, setAuth, clearAuth, setLoading, setWorkspace } = useAuthStore()

  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true)
      try {
        const data = await authApi.refresh()
        if (data) {
          setAuth(data.user, data.accessToken, data.workspace?.id)
          setView('dashboard')
        } else {
          setView('landing')
        }
      } catch {
        setView('landing')
      } finally {
        setLoading(false)
      }
    }
    checkAuth()
  }, [setAuth, clearAuth, setLoading, setWorkspace])

  useEffect(() => {
    if (isAuthenticated && (view === 'landing' || view === 'login' || view === 'register')) {
      setView('dashboard')
    }
  }, [isAuthenticated, view])

  const handleSidebarNav = (nav: SidebarNav) => {
    setSidebarNav(nav)
    setSelectedProjectId(null)
    if (nav === 'dashboard' || nav === 'projects') setView('dashboard')
    else if (nav === 'skills') setView('skills')
    else if (nav === 'activity') setView('activity')
    else if (nav === 'settings') setView('workspace-settings')
    setMobileSidebarOpen(false)
  }

  const handleWorkspaceChange = (workspace: any) => {
    setWorkspace?.(workspace.id)
  }

  const handleSelectProject = (projectId: string) => {
    setSelectedProjectId(projectId)
    setView('project')
    setMobileSidebarOpen(false)
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch { /* ignore */ }
    clearAuth()
    setView('landing')
  }

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K for search (not implemented yet)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        // TODO: Focus search input
      }

      // Ctrl/Cmd + N for new project
      if ((e.ctrlKey || e.metaKey) && e.key === 'n' && isAuthenticated) {
        e.preventDefault()
        setNewProjectOpen(true)
      }

      // Ctrl/Cmd + Shift + F for focus search
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault()
        // TODO: Focus search input
      }

      // Escape to close dialogs
      if (e.key === 'Escape') {
        setNewProjectOpen(false)
        setMobileSidebarOpen(false)
      }

      // Ctrl/Cmd + / to show keyboard shortcuts help
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault()
        // TODO: Show keyboard shortcuts help
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isAuthenticated, setNewProjectOpen, setMobileSidebarOpen])

  if (isLoading) {
    return <LoadingScreen />
  }

  if (!isAuthenticated) {
    return (
      <AnimatePresence mode="wait">
        {view === 'landing' && <LandingPage key="landing" onNavigate={setView} />}
        {view === 'login' && <LoginPage key="login" onNavigate={setView} />}
        {view === 'register' && <RegisterPage key="register" onNavigate={setView} />}
      </AnimatePresence>
    )
  }

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="hidden md:flex md:w-64 md:flex-col border-r border-border bg-sidebar">
        <AppSidebar
          nav={sidebarNav}
          onNav={handleSidebarNav}
          user={user}
          onLogout={handleLogout}
        />
      </aside>

      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <AppSidebar
            nav={sidebarNav}
            onNav={handleSidebarNav}
            user={user}
            onLogout={handleLogout}
          />
        </SheetContent>
      </Sheet>

      <main className="flex-1 min-h-screen flex flex-col">
        <div className="flex-1">
          <header className="md:hidden sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-background/95 backdrop-blur-sm px-4 py-3">
            <Button variant="ghost" size="icon" onClick={() => setMobileSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <span className="font-semibold text-lg">PRD Forge</span>
          </header>

          <AnimatePresence mode="wait">
            {view === 'dashboard' && (
              <DashboardView
                key="dashboard"
                onNewProject={() => setNewProjectOpen(true)}
                onSelectProject={handleSelectProject}
                newProjectOpen={newProjectOpen}
                onNewProjectOpenChange={setNewProjectOpen}
              />
            )}
            {view === 'project' && selectedProjectId && (
              <ProjectDetailView
                key={selectedProjectId}
                projectId={selectedProjectId}
                onBack={() => { setView('dashboard'); setSidebarNav('dashboard') }}
              />
            )}
            {view === 'skills' && <SkillsView key="skills" />}
            {view === 'activity' && <AgentRunsView key="activity" />}
            {view === 'app-settings' && <AppSettingsView key="settings" onLogout={handleLogout} />}
            {view === 'workspace-settings' && user?.workspaceId && (
              <WorkspaceSettings key="workspace-settings" workspaceId={user.workspaceId} />
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}
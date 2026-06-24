'use client'

import type { SidebarNav } from '@/lib/app-types'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sparkles, LayoutDashboard, FolderKanban, Wrench, ClipboardList, Settings, LogOut, Globe } from 'lucide-react'
import { WorkspaceSelector } from '@/components/workspace/WorkspaceSelector'

interface AppSidebarProps {
  nav: SidebarNav
  onNav: (n: SidebarNav) => void
  user: { name: string | null; email: string; role: string } | null
  onLogout: () => void
}

const navItems: { id: SidebarNav; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'skills', label: 'Skills', icon: Wrench },
  { id: 'activity', label: 'Activity', icon: ClipboardList },
  { id: 'settings', label: 'Workspace', icon: Globe },
]

export function AppSidebar({ nav, onNav, user, onLogout }: AppSidebarProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-5 h-16 border-b border-border flex-shrink-0">
        <Sparkles className="h-6 w-6 text-amber-500" />
        <span className="font-bold text-lg">PRD Forge</span>
      </div>

      <div className="px-3 py-2 border-b border-border">
        <WorkspaceSelector />
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1">
        {navItems.map((item) => (
          <Button
            key={item.id}
            variant={nav === item.id ? 'secondary' : 'ghost'}
            className="w-full justify-start gap-3 h-10 px-3"
            onClick={() => onNav(item.id)}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Button>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 mb-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-amber-500/10 text-amber-600 dark:text-amber-500 text-sm font-medium">
              {user?.name?.charAt(0)?.toUpperCase() || user?.email.charAt(0).toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.name || 'User'}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-muted-foreground h-8" onClick={onLogout}>
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </Button>
      </div>
    </div>
  )
}
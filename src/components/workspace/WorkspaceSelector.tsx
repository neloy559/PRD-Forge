'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { workspacesApi } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Plus, Globe, Users, ChevronDown, Settings } from 'lucide-react'

interface WorkspaceSelectorProps {
  onWorkspaceChange?: (workspace: any) => void
}

export function WorkspaceSelector({ onWorkspaceChange }: WorkspaceSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  const { data: workspaces = [], isLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => workspacesApi.list(),
  })

  const createWorkspace = useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      workspacesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  const currentWorkspace = workspaces.find((w) => w.id === user?.workspaceId)

  if (isLoading) {
    return (
      <Button variant="outline" disabled className="w-full justify-start gap-2">
        <div className="h-4 w-4 rounded-full bg-muted animate-pulse" />
        <div className="h-3 w-20 bg-muted rounded animate-pulse" />
      </Button>
    )
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-between gap-2 h-auto p-3 min-h-[44px]"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Globe className="h-4 w-4 flex-shrink-0" />
            <div className="text-left min-w-0 flex-1">
              <p className="font-medium truncate">
                {currentWorkspace?.name || 'Select workspace'}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {currentWorkspace?.slug || 'No workspace selected'}
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 flex-shrink-0" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Switch Workspace</DialogTitle>
          <DialogDescription>
            Select or create a workspace to work in.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {workspaces.length === 0 ? (
            <div className="text-center py-8">
              <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-2">No workspaces found</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first workspace to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
              {workspaces.map((workspace) => (
                <Card
                  key={workspace.id}
                  className={`cursor-pointer transition-colors hover:bg-muted/50 ${currentWorkspace?.id === workspace.id ? 'border-amber-500 bg-amber-500/5' : ''}`}
                  onClick={() => {
                    onWorkspaceChange?.(workspace)
                    setIsOpen(false)
                  }}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-amber-500/10 text-amber-600 dark:text-amber-500 text-sm font-medium">
                          {workspace.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{workspace.name}</p>
                        <p className="text-xs text-muted-foreground truncate">/{workspace.slug}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        {workspace.userRole === 'owner' && (
                          <Badge variant="secondary" className="text-xs">Owner</Badge>
                        )}
                        {currentWorkspace?.id === workspace.id && (
                          <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-500 text-xs">Active</Badge>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="pt-2 border-t">
            <DialogTitle className="text-sm font-medium mb-2">Create New Workspace</DialogTitle>
            <CreateWorkspaceForm onSuccess={() => setIsOpen(false)} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CreateWorkspaceForm({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()

  const createWorkspace = useMutation({
    mutationFn: (data: { name: string; description?: string }) =>
      workspacesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      setName('')
      setDescription('')
      setIsOpen(false)
      onSuccess()
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    createWorkspace.mutate({ name: name.trim(), description: description.trim() || undefined })
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-2">
          <Plus className="h-4 w-4" />
          New Workspace
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Workspace</DialogTitle>
          <DialogDescription>
            Create a new workspace to organize your projects.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="workspace-name" className="text-sm font-medium">
              Workspace Name *
            </label>
            <input
              id="workspace-name"
              type="text"
              placeholder="e.g., Acme Corp"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="workspace-desc" className="text-sm font-medium">
              Description
            </label>
            <textarea
              id="workspace-desc"
              placeholder="Brief description of the workspace..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
              disabled={createWorkspace.isPending || !name.trim()}
            >
              {createWorkspace.isPending && <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Create
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
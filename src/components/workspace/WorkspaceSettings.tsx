'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { workspacesApi } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { pageVariants } from '@/lib/animations'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Users, Settings, Globe, Shield, Trash2, Loader2, UserPlus, UserMinus, Crown } from 'lucide-react'

interface WorkspaceSettingsProps {
  workspaceId: string
}

export function WorkspaceSettings({ workspaceId }: WorkspaceSettingsProps) {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const [isEditing, setIsEditing] = useState(false)

  const { data: workspace, isLoading } = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: () => workspacesApi.get(workspaceId),
    enabled: !!workspaceId,
  })

  const updateWorkspace = useMutation({
    mutationFn: (data: Partial<{ name: string; description?: string }>) =>
      workspacesApi.update(workspaceId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      toast.success('Workspace updated!')
      setIsEditing(false)
    },
    onError: (err: any) => toast.error(err.message || 'Failed to update workspace'),
  })

  const deleteWorkspace = useMutation({
    mutationFn: () => workspacesApi.delete(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      toast.success('Workspace deleted')
      // Redirect to landing or home
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete workspace'),
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardContent className="p-6 space-y-4">
                <Skeleton className="h-6 w-48" />
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              </CardContent>
            </Card>
          </div>
          <div>
            <Card>
              <CardContent className="p-6">
                <Skeleton className="h-6 w-32 mb-4" />
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  if (!workspace) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Globe className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">Workspace not found</h3>
          <p className="text-muted-foreground text-sm">The workspace you're looking for doesn't exist or you don't have access.</p>
        </CardContent>
      </Card>
    )
  }

  const isOwner = user?.id === workspace.ownerId

  return (
    <motion.div
      className="space-y-6"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Workspace Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your workspace details and members.</p>
        </div>
        {isOwner && (
          <Button
            variant="outline"
            onClick={() => setIsEditing(!isEditing)}
            className="gap-2"
          >
            <Settings className="h-4 w-4" />
            {isEditing ? 'Cancel' : 'Edit'}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Workspace Details</CardTitle>
              <CardDescription>Basic information about your workspace.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isEditing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    updateWorkspace.mutate({ name: workspace.name, description: workspace.description })
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <Label htmlFor="workspace-name">Workspace Name</Label>
                    <Input
                      id="workspace-name"
                      value={workspace.name}
                      onChange={(e) => updateWorkspace.mutate({ name: e.target.value })}
                      placeholder="Enter workspace name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="workspace-desc">Description</Label>
                    <Textarea
                      id="workspace-desc"
                      value={workspace.description || ''}
                      onChange={(e) => updateWorkspace.mutate({ description: e.target.value || undefined })}
                      placeholder="Enter description"
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button
                      type="submit"
                      className="bg-amber-600 hover:bg-amber-700 text-white"
                      disabled={updateWorkspace.isPending}
                    >
                      {updateWorkspace.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Save Changes
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-lg bg-amber-500/10 flex items-center justify-center">
                      <Globe className="h-6 w-6 text-amber-600 dark:text-amber-500" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg">{workspace.name}</h3>
                      <p className="text-sm text-muted-foreground">/ {workspace.slug}</p>
                    </div>
                  </div>

                  {workspace.description && (
                    <div className="pl-15">
                      <p className="text-sm text-muted-foreground">{workspace.description}</p>
                    </div>
                  )}

                  <div className="pt-2 space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Shield className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Owner:</span>
                      <span className="font-medium">{workspace.owner?.name || workspace.owner?.email}</span>
                      {workspace.ownerId === user?.id && (
                        <Badge variant="secondary" className="text-xs ml-1">You</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Workspace ID:</span>
                      <span className="font-mono text-xs">{workspace.id}</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {isOwner && (
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
                <CardDescription>
                  Permanently delete this workspace. This action cannot be undone.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Workspace
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete &quot;{workspace.name}&quot;?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently delete the workspace, all projects, conversations, PRD versions, and agent run history.
                        This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => deleteWorkspace.mutate()}
                        className="bg-destructive text-white hover:bg-destructive/90"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Workspace Members</CardTitle>
              <CardDescription>People who have access to this workspace.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Total Members:</span>
                </div>
                <Badge variant="secondary">1 (you)</Badge>
              </div>

              <div className="pt-2 space-y-2">
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-amber-500/10 text-amber-600 dark:text-amber-500 text-sm font-medium">
                      {workspace.owner?.name?.charAt(0)?.toUpperCase() || workspace.owner?.email?.charAt(0)?.toUpperCase() || 'O'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {workspace.owner?.name || workspace.owner?.email}
                    </p>
                    <p className="text-xs text-muted-foreground">Owner</p>
                  </div>
                  <Crown className="h-4 w-4 text-amber-500" />
                </div>
              </div>

              {isOwner && (
                <div className="pt-4 border-t">
                  <Button variant="outline" size="sm" className="w-full gap-2" disabled>
                    <UserPlus className="h-4 w-4" />
                    Invite Members
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </motion.div>
  )
}
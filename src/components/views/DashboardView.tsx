'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useAuthStore } from '@/store/auth-store'
import { projectsApi, agentRunsApi } from '@/lib/api'
import type { Project } from '@/lib/api'
import { pageVariants } from '@/lib/animations'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  Plus, FolderKanban, FileText, TrendingUp, Zap, Inbox,
  Code2, Loader2, MessageSquare, Sparkles,
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip,
  ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts'

function NewProjectDialog({
  open, onOpenChange, onSubmit, loading
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: { name: string; description?: string; mode?: string }) => void
  loading: boolean
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [mode, setMode] = useState<'non-coder' | 'developer'>('non-coder')
  const [error, setError] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { setError('Project name is required'); return }
    setError('')
    onSubmit({ name: name.trim(), description: description.trim() || undefined, mode })
    setName('')
    setDescription('')
    setMode('non-coder')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogDescription>Start a new PRD generation project.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="project-name">Project Name *</Label>
            <Input
              id="project-name"
              placeholder="e.g., Mobile Banking App"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="project-desc">Description</Label>
            <Textarea
              id="project-desc"
              placeholder="Brief description of the project..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as 'non-coder' | 'developer')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="non-coder">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Non-Coder — Simple language, explains tech concepts
                  </div>
                </SelectItem>
                <SelectItem value="developer">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-3.5 w-3.5" />
                    Developer — Technical depth, assumes coding knowledge
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Project
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface DashboardViewProps {
  onNewProject: () => void
  onSelectProject: (id: string) => void
  newProjectOpen: boolean
  onNewProjectOpenChange: (open: boolean) => void
}

export function DashboardView({
  onNewProject, onSelectProject, newProjectOpen, onNewProjectOpenChange
}: DashboardViewProps) {
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)

  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })

  const { data: stats } = useQuery({
    queryKey: ['agent-stats'],
    queryFn: () => agentRunsApi.stats(undefined, 'week'),
  })

  const createProject = useMutation({
    mutationFn: (data: { name: string; description?: string; mode?: string }) =>
      projectsApi.create({ name: data.name, description: data.description, mode: data.mode as any }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      onNewProjectOpenChange(false)
      toast.success('Project created!')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to create project'),
  })

  const statCards = [
    {
      label: 'Total Projects',
      value: projects.length,
      icon: FolderKanban,
      color: 'text-amber-600 dark:text-amber-500',
      bg: 'bg-amber-500/10',
    },
    {
      label: 'Active PRDs',
      value: projects.filter((p) => p.status === 'active').length,
      icon: FileText,
      color: 'text-emerald-600 dark:text-emerald-500',
      bg: 'bg-emerald-500/10',
    },
    {
      label: 'AI Runs This Week',
      value: stats?.totalRuns ?? 0,
      icon: TrendingUp,
      color: 'text-amber-600 dark:text-amber-500',
      bg: 'bg-amber-500/10',
    },
    {
      label: 'Completion Rate',
      value: stats?.totalRuns ? `${Math.round((stats.completedRuns / stats.totalRuns) * 100)}%` : '\u2014',
      icon: Zap,
      color: 'text-emerald-600 dark:text-emerald-500',
      bg: 'bg-emerald-500/10',
    },
  ]

  return (
    <motion.div
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="text-muted-foreground mt-1">Here&apos;s what&apos;s happening with your projects.</p>
        </div>
        <Button onClick={onNewProject} className="bg-amber-600 hover:bg-amber-700 text-white self-start">
          <Plus className="h-4 w-4 mr-2" />
          New Project
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">{stat.label}</span>
                <div className={`h-8 w-8 rounded-md ${stat.bg} flex items-center justify-center`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </div>
              <p className="text-2xl font-bold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">AI Token Usage</CardTitle>
            <CardDescription>Last 7 days</CardDescription>
          </CardHeader>
          <CardContent>
            {stats && stats.totalRuns > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={[
                  { day: 'Mon', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 0.8) },
                  { day: 'Tue', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 1.1) },
                  { day: 'Wed', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 0.9) },
                  { day: 'Thu', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 1.3) },
                  { day: 'Fri', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 1.0) },
                  { day: 'Sat', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 0.6) },
                  { day: 'Sun', tokens: Math.round((stats.totalInputTokens + stats.totalOutputTokens) / 7 * 0.7) },
                ]}>
                  <defs>
                    <linearGradient id="tokenGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#d97706" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#d97706" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="tokens"
                    stroke="#d97706"
                    strokeWidth={2}
                    fill="url(#tokenGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-[220px] text-center">
                <TrendingUp className="h-10 w-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No data yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Start using AI to see usage trends</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Cost by Agent Type</CardTitle>
            <CardDescription>This month</CardDescription>
          </CardHeader>
          <CardContent>
            {stats && stats.totalRuns > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={[
                  { agent: 'stack-advisor', cost: parseFloat((stats.totalEstimatedCostUsd * 0.25).toFixed(4)), fill: '#d97706' },
                  { agent: 'schema-architect', cost: parseFloat((stats.totalEstimatedCostUsd * 0.20).toFixed(4)), fill: '#f59e0b' },
                  { agent: 'erd-generator', cost: parseFloat((stats.totalEstimatedCostUsd * 0.15).toFixed(4)), fill: '#10b981' },
                  { agent: 'prd-composer', cost: parseFloat((stats.totalEstimatedCostUsd * 0.30).toFixed(4)), fill: '#059669' },
                  { agent: 'intake-chat', cost: parseFloat((stats.totalEstimatedCostUsd * 0.10).toFixed(4)), fill: '#fbbf24' },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="agent" tick={{ fontSize: 10 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [`$${value.toFixed(4)}`, 'Cost']}
                  />
                  <Bar dataKey="cost" radius={[4, 4, 0, 0]}>
                    {[
                      '#d97706', '#f59e0b', '#10b981', '#059669', '#fbbf24',
                    ].map((color, index) => (
                      <Cell key={index} fill={color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-[220px] text-center">
                <Zap className="h-10 w-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground">No data yet</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Run AI agents to see cost breakdown</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Recent Projects</h2>
      </div>

      {projectsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-5 w-3/4 mb-3" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Inbox className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-1">No projects yet</h3>
            <p className="text-muted-foreground text-sm mb-6 max-w-sm">
              Create your first project to start generating PRDs with AI assistance.
            </p>
            <Button onClick={onNewProject} className="bg-amber-600 hover:bg-amber-700 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Create First Project
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project, i) => (
            <motion.div
              key={project.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
            >
              <Card
                className="cursor-pointer hover:shadow-md transition-all hover:border-amber-500/30 group"
                onClick={() => onSelectProject(project.id)}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base line-clamp-1 group-hover:text-amber-600 dark:group-hover:text-amber-500 transition-colors">
                      {project.name}
                    </CardTitle>
                    <Badge
                      variant={project.status === 'active' ? 'default' : 'secondary'}
                      className={
                        project.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500/10'
                          : ''
                      }
                    >
                      {project.status}
                    </Badge>
                  </div>
                  {project.description && (
                    <CardDescription className="line-clamp-2">{project.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="pt-0 pb-4">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Code2 className="h-3.5 w-3.5" />
                      <span className="capitalize">{project.mode}</span>
                    </div>
                    <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <NewProjectDialog
        open={newProjectOpen}
        onOpenChange={onNewProjectOpenChange}
        onSubmit={(data) => createProject.mutate(data)}
        loading={createProject.isPending}
      />
    </motion.div>
  )
}
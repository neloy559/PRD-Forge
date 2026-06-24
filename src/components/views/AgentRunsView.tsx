'use client'

import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { agentRunsApi } from '@/lib/api'
import { pageVariants } from '@/lib/animations'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClipboardList } from 'lucide-react'

function statusBadge(status: string) {
  switch (status) {
    case 'completed':
      return <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500/10 text-xs">completed</Badge>
    case 'failed':
      return <Badge className="bg-red-500/10 text-red-600 dark:text-red-500 hover:bg-red-500/10 text-xs">failed</Badge>
    case 'running':
      return <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-500 hover:bg-amber-500/10 text-xs">running</Badge>
    default:
      return <Badge variant="secondary" className="text-xs">{status}</Badge>
  }
}

function formatDuration(startedAt: string, completedAt?: string) {
  const start = new Date(startedAt).getTime()
  const end = completedAt ? new Date(completedAt).getTime() : Date.now()
  const seconds = Math.round((end - start) / 1000)
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}m ${secs}s`
}

export function AgentRunsView() {
  const { data: runs = [], isLoading } = useQuery({
    queryKey: ['agent-runs'],
    queryFn: () => agentRunsApi.list(),
  })

  const { data: stats } = useQuery({
    queryKey: ['agent-stats-activity'],
    queryFn: () => agentRunsApi.stats(undefined, 'month'),
  })

  const totalCost = stats?.totalEstimatedCostUsd ?? 0
  const successRate = stats?.totalRuns
    ? Math.round((stats.completedRuns / stats.totalRuns) * 100)
    : 0

  return (
    <motion.div
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <h1 className="text-2xl sm:text-3xl font-bold mb-6">Activity</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Total Runs</p>
            <p className="text-2xl font-bold">{stats?.totalRuns ?? runs.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Total Cost</p>
            <p className="text-2xl font-bold">${totalCost.toFixed(4)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground mb-1">Success Rate</p>
            <p className="text-2xl font-bold">{stats?.totalRuns ? `${successRate}%` : '\u2014'}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent Agent Runs</CardTitle>
          <CardDescription>All AI agent executions across your projects.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-5 w-16" />
                  <Skeleton className="h-5 w-16" />
                </div>
              ))}
            </div>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <ClipboardList className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold text-lg mb-1">No agent runs yet</h3>
              <p className="text-muted-foreground text-sm max-w-sm">
                Agent runs will appear here once you start generating PRDs or chatting with AI.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent Type</TableHead>
                    <TableHead className="hidden sm:table-cell">Model</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Tokens (In/Out)</TableHead>
                    <TableHead className="hidden lg:table-cell">Cost</TableHead>
                    <TableHead className="hidden sm:table-cell">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((run) => (
                    <TableRow key={run.id}>
                      <TableCell className="font-mono text-xs font-medium">{run.agentType}</TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">{run.modelUsed}</TableCell>
                      <TableCell>{statusBadge(run.status)}</TableCell>
                      <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                        {run.inputTokens ?? 0} / {run.outputTokens ?? 0}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-xs">
                        ${run.estimatedCostUsd ?? '0.0000'}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                        {formatDuration(run.startedAt, run.completedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
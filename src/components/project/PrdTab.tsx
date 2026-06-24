'use client'

import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { prdApi } from '@/lib/api'
import type { PrdVersion } from '@/lib/api'
import { toast } from 'sonner'
import ReactMarkdown from 'react-markdown'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ErdVisualization } from '@/components/erd-visualization'
import { FileText, Share2, Cpu, Database, Network } from 'lucide-react'

interface PrdTabProps {
  projectId: string
}

export function PrdTab({ projectId }: PrdTabProps) {
  const queryClient = useQueryClient()

  const { data: versions = [], isLoading } = useQuery({
    queryKey: ['prd-versions', projectId],
    queryFn: () => prdApi.versions(projectId),
  })

  const latestVersion = versions.length > 0 ? versions.reduce((a, b) => a.version > b.version ? a : b) : null

  const shareMutation = useMutation({
    mutationFn: () => {
      if (!latestVersion) throw new Error('No PRD to share')
      return prdApi.share(latestVersion.id)
    },
    onSuccess: (data) => {
      navigator.clipboard.writeText(`${window.location.origin}/shared/${data.token}`)
      toast.success('Share link copied to clipboard!')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to share'),
  })

  let techStack: any[] = []
  let dbSchema: any[] = []
  let erdData: any = null

  if (latestVersion?.techStack) {
    try { techStack = JSON.parse(latestVersion.techStack) } catch { /* ignore */ }
  }
  if (latestVersion?.dbSchema) {
    try { dbSchema = JSON.parse(latestVersion.dbSchema) } catch { /* ignore */ }
  }
  if (latestVersion?.erdData) {
    try { erdData = JSON.parse(latestVersion.erdData) } catch { /* ignore */ }
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (!latestVersion) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-20 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="font-semibold text-lg mb-2">No PRD generated yet</h3>
          <p className="text-muted-foreground text-sm max-w-md">
            Start chatting about your project idea first. Once you&apos;ve provided enough context,
            you can generate a comprehensive PRD document.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold mb-1">{latestVersion.title}</h2>
              <p className="text-sm text-muted-foreground">
                Version {latestVersion.version} · {new Date(latestVersion.createdAt).toLocaleDateString()}
              </p>
              {latestVersion.summary && (
                <p className="text-sm text-muted-foreground mt-2 max-w-2xl">{latestVersion.summary}</p>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={() => shareMutation.mutate()} disabled={shareMutation.isPending}>
              <Share2 className="h-4 w-4 mr-2" />
              {shareMutation.isPending ? 'Copying...' : 'Share PRD'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {techStack.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4 text-amber-500" />
              Recommended Tech Stack
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {techStack.map((item: any, i: number) => (
                <div key={i} className="rounded-lg border border-border p-3">
                  <p className="font-medium text-sm">{item.category || item.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.technology || item.value || item.description}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {dbSchema.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4 text-amber-500" />
              Database Schema
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Table</TableHead>
                    <TableHead>Column</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="hidden sm:table-cell">Constraints</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dbSchema.map((table: any, i: number) =>
                    (table.columns || []).map((col: any, j: number) => (
                      <TableRow key={`${i}-${j}`}>
                        {j === 0 && (
                          <TableCell rowSpan={(table.columns || []).length} className="font-medium">
                            {table.name || table.tableName}
                          </TableCell>
                        )}
                        <TableCell className="font-mono text-xs">{col.name || col.field}</TableCell>
                        <TableCell className="font-mono text-xs">{col.type || col.dataType}</TableCell>
                        <TableCell className="hidden sm:table-cell text-xs text-muted-foreground">
                          {(col.constraints || col.key || []).join(', ') || '\u2014'}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {erdData && erdData.entities && erdData.entities.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Network className="h-4 w-4 text-amber-500" />
              Entity Relationship Diagram
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ErdVisualization entities={erdData.entities} relationships={erdData.relationships || []} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Full PRD Document</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="markdown-content">
            <ReactMarkdown>{latestVersion.content}</ReactMarkdown>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
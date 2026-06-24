'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { prdApi } from '@/lib/api'
import type { PrdVersion } from '@/lib/api'
import ReactMarkdown from 'react-markdown'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { GitBranch } from 'lucide-react'

interface VersionsTabProps {
  projectId: string
}

export function VersionsTab({ projectId }: VersionsTabProps) {
  const [selectedVersion, setSelectedVersion] = useState<PrdVersion | null>(null)

  const { data: versions = [], isLoading } = useQuery({
    queryKey: ['prd-versions', projectId],
    queryFn: () => prdApi.versions(projectId),
  })

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    )
  }

  if (versions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <GitBranch className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">No versions yet</h3>
          <p className="text-muted-foreground text-sm">Generate a PRD from the Chat tab to create your first version.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Version History</h3>
        <p className="text-sm text-muted-foreground">{versions.length} version{versions.length !== 1 ? 's' : ''}</p>
      </div>

      <div className="space-y-2">
        {versions.sort((a, b) => b.version - a.version).map((v) => (
          <Card
            key={v.id}
            className="cursor-pointer hover:shadow-sm transition-shadow"
            onClick={() => setSelectedVersion(selectedVersion?.id === v.id ? null : v)}
          >
            <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <GitBranch className="h-5 w-5 text-amber-600 dark:text-amber-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">v{v.version} — {v.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(v.createdAt).toLocaleDateString()} · {new Date(v.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
              <Badge
                variant={v.status === 'published' ? 'default' : 'secondary'}
                className={
                  v.status === 'published'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500/10 flex-shrink-0'
                    : 'flex-shrink-0'
                }
              >
                {v.status}
              </Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      <AnimatePresence>
        {selectedVersion && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">Version {selectedVersion.version} Content</CardTitle>
                <CardDescription>{selectedVersion.title}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="markdown-content max-h-96 overflow-y-auto custom-scrollbar">
                  <ReactMarkdown>{selectedVersion.content}</ReactMarkdown>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {versions.length >= 2 && (
        <p className="text-xs text-muted-foreground text-center pt-2">
          Compare versions by clicking on each to view their content side by side.
        </p>
      )}
    </div>
  )
}
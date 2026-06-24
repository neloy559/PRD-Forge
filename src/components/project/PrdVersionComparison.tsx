'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { prdApi } from '@/lib/api'
import type { PrdVersion } from '@/lib/api'
import ReactMarkdown from 'react-markdown'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { GitCompare, FileText, History, ChevronLeft, ChevronRight, X } from 'lucide-react'

interface PrdVersionComparisonProps {
  projectId: string
}

export function PrdVersionComparison({ projectId }: PrdVersionComparisonProps) {
  const [selectedVersions, setSelectedVersions] = useState<string[]>([])
  const [comparisonMode, setComparisonMode] = useState<'side-by-side' | 'unified'>('side-by-side')

  const { data: versions = [], isLoading } = useQuery({
    queryKey: ['prd-versions', projectId],
    queryFn: () => prdApi.versions(projectId),
  })

  const sortedVersions = versions.sort((a, b) => b.version - a.version)

  const handleVersionSelect = (versionId: string) => {
    setSelectedVersions((prev) => {
      if (prev.includes(versionId)) {
        return prev.filter((id) => id !== versionId)
      } else if (prev.length < 2) {
        return [...prev, versionId]
      } else {
        return [prev[0], versionId]
      }
    })
  }

  const getVersionContent = (versionId: string) => {
    const version = versions.find((v) => v.id === versionId)
    if (!version) return null

    return {
      title: version.title,
      content: version.content,
      version: version.version,
      createdAt: version.createdAt,
      status: version.status,
      summary: version.summary,
    }
  }

  const versionA = getVersionContent(selectedVersions[0])
  const versionB = getVersionContent(selectedVersions[1])

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1">
            <Card>
              <CardContent className="p-4">
                <Skeleton className="h-6 w-32 mb-4" />
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
          <div className="lg:col-span-2">
            <Card>
              <CardContent className="p-6">
                <Skeleton className="h-8 w-48 mb-4" />
                <div className="space-y-3">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/6" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  if (versions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <GitCompare className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">No PRD versions to compare</h3>
          <p className="text-muted-foreground text-sm max-w-md">
            Generate a PRD from the Chat tab to create your first version, then you can compare multiple versions.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">PRD Version Comparison</h1>
          <p className="text-muted-foreground mt-1">
            Compare up to two PRD versions side by side or in unified diff view.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={comparisonMode === 'side-by-side' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setComparisonMode('side-by-side')}
          >
            Side by Side
          </Button>
          <Button
            variant={comparisonMode === 'unified' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setComparisonMode('unified')}
          >
            Unified
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4" />
                Version History
              </CardTitle>
              <CardDescription>
                Select up to 2 versions to compare
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {sortedVersions.map((version) => {
                const isSelected = selectedVersions.includes(version.id)
                const isDisabled = !isSelected && selectedVersions.length >= 2

                return (
                  <Card
                    key={version.id}
                    className={`cursor-pointer transition-all hover:shadow-sm ${isSelected ? 'border-amber-500 bg-amber-500/5' : ''}
                    ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
                    onClick={() => !isDisabled && handleVersionSelect(version.id)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex-shrink-0 h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                            <FileText className="h-4 w-4 text-amber-600 dark:text-amber-500" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{version.title}</p>
                            <p className="text-xs text-muted-foreground">
                              v{version.version} • {new Date(version.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={version.status === 'published' ? 'default' : 'secondary'}
                          className="text-xs ml-2"
                        >
                          {version.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          {selectedVersions.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <GitCompare className="h-16 w-16 text-muted-foreground/40 mb-4" />
                <h3 className="font-semibold text-lg mb-2">No versions selected</h3>
                <p className="text-muted-foreground text-sm max-w-md">
                  Select up to two versions from the list to compare their content, changes, and differences.
                </p>
              </CardContent>
            </Card>
          ) : selectedVersions.length === 1 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <GitCompare className="h-16 w-16 text-muted-foreground/40 mb-4" />
                <h3 className="font-semibold text-lg mb-2">Select a second version</h3>
                <p className="text-muted-foreground text-sm max-w-md">
                  Select one more version to compare side by side or in unified diff view.
                </p>
              </CardContent>
            </Card>
          ) : (
            comparisonMode === 'side-by-side' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {versionA && (
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Version {versionA.version}</CardTitle>
                        <Badge variant="outline" className="text-xs">v{versionA.version}</Badge>
                      </div>
                      <CardDescription>{versionA.title}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {versionA.summary && (
                        <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                          <p className="text-sm font-medium mb-1">Summary:</p>
                          <p className="text-sm text-muted-foreground">{versionA.summary}</p>
                        </div>
                      )}
                      <div className="markdown-content max-h-96 overflow-y-auto custom-scrollbar">
                        <ReactMarkdown>{versionA.content}</ReactMarkdown>
                      </div>
                    </CardContent>
                  </Card>
                )}
                {versionB && (
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Version {versionB.version}</CardTitle>
                        <Badge variant="outline" className="text-xs">v{versionB.version}</Badge>
                      </div>
                      <CardDescription>{versionB.title}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {versionB.summary && (
                        <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                          <p className="text-sm font-medium mb-1">Summary:</p>
                          <p className="text-sm text-muted-foreground">{versionB.summary}</p>
                        </div>
                      )}
                      <div className="markdown-content max-h-96 overflow-y-auto custom-scrollbar">
                        <ReactMarkdown>{versionB.content}</ReactMarkdown>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Unified Diff View</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">v{versionA?.version}</Badge>
                      <ChevronLeft className="h-4 w-4 text-muted-foreground" />
                      <Badge variant="outline" className="text-xs">v{versionB?.version}</Badge>
                    </div>
                  </div>
                  <CardDescription>
                    Changes between Version {versionA?.version} and Version {versionB?.version}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-semibold text-sm mb-3">Added/Changed Content:</h3>
                      <div className="space-y-2">
                        {versionA?.content.split('\n').map((line, i) => {
                          const lineB = versionB?.content.split('\n')[i]
                          if (line !== lineB) {
                            return (
                              <div key={i} className="flex items-start gap-3 p-2 rounded bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                                <div className="text-xs text-green-600 dark:text-green-400 font-mono mt-0.5">+ {i + 1}</div>
                                <div className="text-sm">{line}</div>
                              </div>
                            )
                          }
                          return null
                        })}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold text-sm mb-3">Removed Content:</h3>
                      <div className="space-y-2">
                        {versionB?.content.split('\n').map((line, i) => {
                          const lineA = versionA?.content.split('\n')[i]
                          if (line !== lineA) {
                            return (
                              <div key={i} className="flex items-start gap-3 p-2 rounded bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                                <div className="text-xs text-red-600 dark:text-red-400 font-mono mt-0.5">- {i + 1}</div>
                                <div className="text-sm line-through text-muted-foreground">{line}</div>
                              </div>
                            )
                          }
                          return null
                        })}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </div>
    </div>
  )
}
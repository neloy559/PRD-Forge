'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { projectsApi } from '@/lib/api'
import { pageVariants } from '@/lib/animations'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ChevronLeft, MessageSquare, FileText, History, Settings, AlertCircle, GitCompare } from 'lucide-react'
import { ChatTab } from '@/components/project/ChatTab'
import { PrdTab } from '@/components/project/PrdTab'
import { PrdVersionComparison } from '@/components/project/PrdVersionComparison'
import { VersionsTab } from '@/components/project/VersionsTab'
import { ProjectSettingsTab } from '@/components/project/ProjectSettingsTab'

interface ProjectDetailViewProps {
  projectId: string
  onBack: () => void
}

export function ProjectDetailView({ projectId, onBack }: ProjectDetailViewProps) {
  const [activeTab, setActiveTab] = useState('chat')

  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId),
  })

  if (projectLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-64 mb-6" />
        <Skeleton className="h-12 w-full mb-8" />
        <div className="space-y-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="p-8 text-center">
        <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">Project not found</h2>
        <Button variant="outline" onClick={onBack}>Go Back</Button>
      </div>
    )
  }

  return (
    <motion.div
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={onBack} className="self-start -ml-2">
          <ChevronLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
      </div>

      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-1">
          <h1 className="text-2xl font-bold">{project.name}</h1>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">{project.mode}</Badge>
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
        </div>
        {project.description && (
          <p className="text-muted-foreground">{project.description}</p>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="chat" className="gap-2">
            <MessageSquare className="h-4 w-4" />
            Chat
          </TabsTrigger>
          <TabsTrigger value="prd" className="gap-2">
            <FileText className="h-4 w-4" />
            PRD Document
          </TabsTrigger>
          <TabsTrigger value="compare" className="gap-2">
            <GitCompare className="h-4 w-4" />
            Compare
          </TabsTrigger>
          <TabsTrigger value="versions" className="gap-2">
            <History className="h-4 w-4" />
            Versions
          </TabsTrigger>
          <TabsTrigger value="settings" className="gap-2">
            <Settings className="h-4 w-4" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="chat">
          <ChatTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="prd">
          <PrdTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="compare">
          <PrdVersionComparison projectId={projectId} />
        </TabsContent>
        <TabsContent value="versions">
          <VersionsTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="settings">
          <ProjectSettingsTab projectId={projectId} project={project} onBack={onBack} />
        </TabsContent>
      </Tabs>
    </motion.div>
  )
}
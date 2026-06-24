'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { skillsApi } from '@/lib/api'
import type { Skill } from '@/lib/api'
import { pageVariants } from '@/lib/animations'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import {
  Plus, Wrench, Package, Globe, FolderOpen, Eye, Trash2, X,
  RefreshCw, Check, Loader2,
} from 'lucide-react'

const ALLOWED_TOOLS = ['web_search', 'schema_validator', 'code_generator', 'file_reader', 'data_analyzer']

function InstallSkillDialog({
  open, onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [promptModule, setPromptModule] = useState('')
  const [selectedTools, setSelectedTools] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  const installSkill = useMutation({
    mutationFn: (data: { name: string; slug: string; description: string; promptModule: string; allowedTools: string[] }) =>
      skillsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skills'] })
      onOpenChange(false)
      resetForm()
      toast.success('Skill installed successfully!')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to install skill'),
  })

  const resetForm = () => {
    setName('')
    setSlug('')
    setDescription('')
    setPromptModule('')
    setSelectedTools([])
    setErrors({})
  }

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    )
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Name is required'
    if (!slug.trim()) errs.slug = 'Slug is required'
    else if (!/^[a-z0-9-]+$/.test(slug)) errs.slug = 'Slug must be lowercase with hyphens only'
    if (!description.trim()) errs.description = 'Description is required'
    if (!promptModule.trim()) errs.promptModule = 'Prompt module is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    installSkill.mutate({
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim(),
      promptModule: promptModule.trim(),
      allowedTools: selectedTools,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) resetForm() }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader>
          <DialogTitle>Install Skill</DialogTitle>
          <DialogDescription>Add a new AI skill module to PRD Forge.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="skill-name">Name *</Label>
            <Input id="skill-name" placeholder="e.g., Fintech Analyzer" value={name} onChange={(e) => setName(e.target.value)} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-slug">Slug *</Label>
            <Input id="skill-slug" placeholder="e.g., fintech-analyzer" value={slug} onChange={(e) => setSlug(e.target.value)} className="font-mono text-sm" />
            {errors.slug && <p className="text-xs text-destructive">{errors.slug}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-desc">Description *</Label>
            <Textarea id="skill-desc" placeholder="What does this skill do?" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="skill-prompt">Prompt Module *</Label>
            <Textarea
              id="skill-prompt"
              placeholder="Enter the system prompt for this skill..."
              value={promptModule}
              onChange={(e) => setPromptModule(e.target.value)}
              rows={6}
              className="font-mono text-xs"
            />
            {errors.promptModule && <p className="text-xs text-destructive">{errors.promptModule}</p>}
          </div>
          <div className="space-y-2">
            <Label>Allowed Tools</Label>
            <div className="flex flex-wrap gap-2">
              {ALLOWED_TOOLS.map((tool) => (
                <Badge
                  key={tool}
                  variant={selectedTools.includes(tool) ? 'default' : 'outline'}
                  className="cursor-pointer select-none text-xs"
                  onClick={() => toggleTool(tool)}
                >
                  {selectedTools.includes(tool) && <Check className="h-2.5 w-2.5 mr-1" />}
                  {tool}
                </Badge>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white" disabled={installSkill.isPending}>
              {installSkill.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Install
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function SkillsView() {
  const queryClient = useQueryClient()
  const [installOpen, setInstallOpen] = useState(false)
  const [detailSkill, setDetailSkill] = useState<Skill | null>(null)

  const { data: skills = [], isLoading } = useQuery({
    queryKey: ['skills'],
    queryFn: () => skillsApi.list(),
  })

  const toggleSkill = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      skillsApi.update(id, { isActive: !isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skills'] })
      toast.success('Skill updated!')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to update skill'),
  })

  const deleteSkill = useMutation({
    mutationFn: (id: string) => skillsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skills'] })
      setDetailSkill(null)
      toast.success('Skill deleted')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete skill'),
  })

  const reloadSkills = useMutation({
    mutationFn: () => skillsApi.reload(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['skills'] })
      toast.success('Skills reloaded from filesystem')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to reload skills'),
  })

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
          <h1 className="text-2xl sm:text-3xl font-bold">Skills</h1>
          <p className="text-muted-foreground mt-1">Manage AI skill modules for your PRD generation.</p>
        </div>
        <div className="flex gap-2 self-start">
          <Button variant="outline" size="sm" onClick={() => reloadSkills.mutate()} disabled={reloadSkills.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${reloadSkills.isPending ? 'animate-spin' : ''}`} />
            Reload
          </Button>
          <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white" onClick={() => setInstallOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Install Skill
          </Button>
        </div>
      </div>

      {isLoading ? (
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
      ) : skills.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Wrench className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">No skills installed</h3>
            <p className="text-muted-foreground text-sm mb-6 max-w-sm">
              Install skill modules to extend PRD Forge&apos;s capabilities with specialized AI behaviors.
            </p>
            <Button className="bg-amber-600 hover:bg-amber-700 text-white" onClick={() => setInstallOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Install Your First Skill
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {skills.map((skill, i) => (
            <motion.div
              key={skill.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
            >
              <Card className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="h-8 w-8 rounded-md bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                        <Package className="h-4 w-4 text-amber-600 dark:text-amber-500" />
                      </div>
                      <CardTitle className="text-sm truncate">{skill.name}</CardTitle>
                    </div>
                    <Switch
                      checked={skill.isActive}
                      onCheckedChange={() => toggleSkill.mutate({ id: skill.id, isActive: skill.isActive })}
                    />
                  </div>
                  <CardDescription className="line-clamp-2 text-xs">{skill.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0 pb-4">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                      {skill.scope === 'GLOBAL' ? <Globe className="h-2.5 w-2.5 mr-0.5" /> : <FolderOpen className="h-2.5 w-2.5 mr-0.5" />}
                      {skill.scope}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">{skill.version}</Badge>
                    <Badge variant="outline" className="text-[10px] px-1.5 py-0">{skill.sourceType.replace('_', ' ')}</Badge>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-7 text-xs"
                      onClick={() => setDetailSkill(detailSkill?.id === skill.id ? null : skill)}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      Details
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete &quot;{skill.name}&quot;?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will permanently remove this skill. This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteSkill.mutate(skill.id)}
                            className="bg-destructive text-white hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {detailSkill && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mt-6"
          >
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{detailSkill.name}</CardTitle>
                    <CardDescription className="text-xs font-mono mt-1">{detailSkill.slug}</CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setDetailSkill(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium mb-1">Prompt Module</p>
                  <pre className="bg-muted rounded-lg p-4 text-xs overflow-x-auto max-h-64 overflow-y-auto custom-scrollbar font-mono whitespace-pre-wrap">
                    {detailSkill.promptModule}
                  </pre>
                </div>
                <div>
                  <p className="text-sm font-medium mb-1">Allowed Tools</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(() => {
                      try {
                        const tools = JSON.parse(detailSkill.allowedTools)
                        return tools.map((t: string) => (
                          <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                        ))
                      } catch {
                        return <span className="text-xs text-muted-foreground">{detailSkill.allowedTools}</span>
                      }
                    })()}
                  </div>
                </div>
                {detailSkill.configSchema && (
                  <div>
                    <p className="text-sm font-medium mb-1">Config Schema</p>
                    <pre className="bg-muted rounded-lg p-4 text-xs overflow-x-auto custom-scrollbar font-mono">
                      {detailSkill.configSchema}
                    </pre>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <InstallSkillDialog open={installOpen} onOpenChange={setInstallOpen} />
    </motion.div>
  )
}
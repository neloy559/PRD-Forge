'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { useTheme } from 'next-themes'
import ReactMarkdown from 'react-markdown'
import { toast } from 'sonner'
import { useAuthStore } from '@/store/auth-store'
import {
  authApi, projectsApi, chatApi, prdApi, skillsApi,
  agentRunsApi, workspacesApi,
  type Project, type ConversationMessage, type PrdVersion,
  type Skill, type AgentRunStats, type Workspace,
} from '@/lib/api'

// ─── shadcn/ui Components ─────────────────────────────────────────────
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// ─── Lucide Icons ─────────────────────────────────────────────────────
import {
  Sparkles, ArrowRight, Brain, Layers, GitBranch, Cpu,
  MessageSquare, FileText, History, Settings, LayoutDashboard,
  LogOut, Plus, Send, ChevronLeft, Sun, Moon, Monitor,
  Copy, ExternalLink, Trash2, RefreshCw, Wrench,
  Globe, FolderOpen, Package, Zap, Bot, User, Mail,
  Lock, Eye, EyeOff, Search, MoreVertical, Pencil,
  Share2, Check, X, AlertCircle, Loader2, Inbox,
  Code2, Database, Network, TrendingUp, FolderKanban,
  Menu, ChevronDown, ClipboardList, Shield,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────

type AppView = 'landing' | 'login' | 'register' | 'dashboard' | 'project' | 'skills' | 'app-settings'
type SidebarNav = 'dashboard' | 'projects' | 'skills' | 'settings'

interface NewProjectForm {
  name: string
  description: string
  mode: 'non-coder' | 'developer'
}

// ─── Animation Variants ──────────────────────────────────────────────

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

const staggerContainer = {
  animate: { transition: { staggerChildren: 0.08 } },
}

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN APP COMPONENT
// ═══════════════════════════════════════════════════════════════════════

export default function Home() {
  const [view, setView] = useState<AppView>('landing')
  const [sidebarNav, setSidebarNav] = useState<SidebarNav>('dashboard')
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  const { isAuthenticated, isLoading, user, setAuth, clearAuth, setLoading } = useAuthStore()

  // Check auth on mount
  useEffect(() => {
    const checkAuth = async () => {
      setLoading(true)
      try {
        const data = await authApi.refresh()
        if (data) {
          setView('dashboard')
        } else {
          setView('landing')
        }
      } catch {
        setView('landing')
      } finally {
        setLoading(false)
      }
    }
    checkAuth()
  }, [setAuth, clearAuth, setLoading])

  // Redirect to dashboard if auth changes
  useEffect(() => {
    if (isAuthenticated && (view === 'landing' || view === 'login' || view === 'register')) {
      setView('dashboard')
    }
  }, [isAuthenticated, view])

  // Sync sidebar nav → view
  const handleSidebarNav = (nav: SidebarNav) => {
    setSidebarNav(nav)
    setSelectedProjectId(null)
    if (nav === 'dashboard' || nav === 'projects') setView('dashboard')
    else if (nav === 'skills') setView('skills')
    else if (nav === 'settings') setView('app-settings')
    setMobileSidebarOpen(false)
  }

  const handleSelectProject = (projectId: string) => {
    setSelectedProjectId(projectId)
    setView('project')
    setMobileSidebarOpen(false)
  }

  const handleLogout = async () => {
    try {
      await authApi.logout()
    } catch { /* ignore */ }
    clearAuth()
    setView('landing')
  }

  if (isLoading) {
    return <LoadingScreen />
  }

  // ─── Auth Views ─────────────────────────────────────────────────
  if (!isAuthenticated) {
    return (
      <AnimatePresence mode="wait">
        {view === 'landing' && <LandingPage key="landing" onNavigate={setView} />}
        {view === 'login' && <LoginPage key="login" onNavigate={setView} />}
        {view === 'register' && <RegisterPage key="register" onNavigate={setView} />}
      </AnimatePresence>
    )
  }

  // ─── App Shell ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col border-r border-border bg-sidebar">
        <AppSidebar
          nav={sidebarNav}
          onNav={handleSidebarNav}
          user={user}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Sidebar */}
      <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <AppSidebar
            nav={sidebarNav}
            onNav={handleSidebarNav}
            user={user}
            onLogout={handleLogout}
          />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 min-h-screen flex flex-col">
        <div className="flex-1">
          {/* Mobile Header */}
          <header className="md:hidden sticky top-0 z-40 flex items-center gap-3 border-b border-border bg-background/95 backdrop-blur-sm px-4 py-3">
            <Button variant="ghost" size="icon" onClick={() => setMobileSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <span className="font-semibold text-lg">PRD Forge</span>
          </header>

          <AnimatePresence mode="wait">
            {view === 'dashboard' && (
              <DashboardView
                key="dashboard"
                onNewProject={() => setNewProjectOpen(true)}
                onSelectProject={handleSelectProject}
                newProjectOpen={newProjectOpen}
                onNewProjectOpenChange={setNewProjectOpen}
              />
            )}
            {view === 'project' && selectedProjectId && (
              <ProjectDetailView
                key={selectedProjectId}
                projectId={selectedProjectId}
                onBack={() => { setView('dashboard'); setSidebarNav('dashboard') }}
              />
            )}
            {view === 'skills' && <SkillsView key="skills" />}
            {view === 'app-settings' && <AppSettingsView key="settings" onLogout={handleLogout} />}
          </AnimatePresence>
        </div>
      </main>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// LOADING SCREEN
// ═══════════════════════════════════════════════════════════════════════

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Sparkles className="h-12 w-12 text-amber-500 animate-pulse" />
        </div>
        <p className="text-muted-foreground text-sm">Loading PRD Forge...</p>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// LANDING PAGE
// ═══════════════════════════════════════════════════════════════════════

function LandingPage({ onNavigate }: { onNavigate: (v: AppView) => void }) {
  const { theme, setTheme } = useTheme()

  return (
    <motion.div
      className="min-h-screen flex flex-col bg-background"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-amber-500" />
            <span className="font-bold text-xl">PRD Forge</span>
          </div>
          <div className="flex items-center gap-3">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                    <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Toggle theme</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <Button variant="ghost" onClick={() => onNavigate('login')}>Sign In</Button>
            <Button onClick={() => onNavigate('register')} className="bg-amber-600 hover:bg-amber-700 text-white">
              Get Started
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="flex-1 flex items-center justify-center py-16 sm:py-24 px-4">
        <motion.div
          className="max-w-3xl mx-auto text-center"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
        >
          <motion.div variants={fadeUp} className="mb-6">
            <Badge variant="secondary" className="px-3 py-1 text-sm font-medium">
              <Sparkles className="h-3.5 w-3.5 mr-1.5 text-amber-500" />
              AI-Powered PRD Generation
            </Badge>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6"
          >
            Transform Ideas into{' '}
            <span className="gradient-text">Production-Ready PRDs</span>{' '}
            with AI
          </motion.h1>

          <motion.p variants={fadeUp} className="text-lg sm:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
            PRD Forge uses intelligent conversation to understand your vision,
            then generates comprehensive product requirement documents your team
            can actually build from.
          </motion.p>

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              size="lg"
              onClick={() => onNavigate('register')}
              className="bg-amber-600 hover:bg-amber-700 text-white px-8 h-12 text-base"
            >
              Start Building for Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button variant="outline" size="lg" onClick={() => onNavigate('login')} className="px-8 h-12 text-base">
              Sign In
            </Button>
          </motion.div>
        </motion.div>
      </section>

      {/* Features */}
      <section className="py-20 px-4 border-t border-border bg-muted/30">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl font-bold mb-3">Everything you need to ship faster</h2>
            <p className="text-muted-foreground text-lg">From idea to implementation-ready PRD in minutes, not days.</p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Brain,
                title: 'AI-Powered Intake',
                desc: 'Chat naturally about your idea. Our AI asks the right questions to extract every detail.',
              },
              {
                icon: Layers,
                title: 'Adaptive Modes',
                desc: 'Non-coder mode explains everything simply. Developer mode dives into technical specifics.',
              },
              {
                icon: GitBranch,
                title: 'Version Control',
                desc: 'Every PRD version is tracked. Compare, revert, and evolve your requirements over time.',
              },
              {
                icon: Cpu,
                title: 'Tech Stack Intelligence',
                desc: 'Get smart tech stack recommendations and database schemas tailored to your project.',
              },
            ].map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.1, duration: 0.4 }}
              >
                <Card className="h-full hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center mb-2">
                      <feature.icon className="h-5 w-5 text-amber-600 dark:text-amber-500" />
                    </div>
                    <CardTitle className="text-base">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl font-bold mb-3">How it works</h2>
            <p className="text-muted-foreground text-lg">Three steps to your perfect PRD.</p>
          </motion.div>

          <div className="space-y-8">
            {[
              {
                step: 1,
                title: 'Describe Your Idea',
                desc: 'Start a conversation with our AI. Tell it about the problem you\'re solving and who you\'re building for.',
              },
              {
                step: 2,
                title: 'AI Refines Requirements',
                desc: 'The AI asks targeted follow-up questions to understand scope, features, user flows, and constraints.',
              },
              {
                step: 3,
                title: 'Generate Your PRD',
                desc: 'With one click, get a comprehensive PRD with tech stack recommendations, DB schema, and ERD diagrams.',
              },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.12, duration: 0.4 }}
                className="flex gap-6 items-start"
              >
                <div className="flex-shrink-0 h-12 w-12 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center">
                  <span className="font-bold text-amber-600 dark:text-amber-500 text-lg">{item.step}</span>
                </div>
                <div className="pt-2">
                  <h3 className="font-semibold text-lg mb-1">{item.title}</h3>
                  <p className="text-muted-foreground">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4 border-t border-border">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">Ready to forge your next PRD?</h2>
          <p className="text-muted-foreground mb-8">Join teams who ship products faster with AI-generated requirements.</p>
          <Button
            size="lg"
            onClick={() => onNavigate('register')}
            className="bg-amber-600 hover:bg-amber-700 text-white px-8"
          >
            Get Started Free <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>PRD Forge &copy; {new Date().getFullYear()}</span>
          </div>
          <p className="text-sm text-muted-foreground">AI-powered product requirement documents</p>
        </div>
      </footer>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// LOGIN PAGE
// ═══════════════════════════════════════════════════════════════════════

function LoginPage({ onNavigate }: { onNavigate: (v: AppView) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const { setAuth } = useAuthStore()

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!email.trim()) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Invalid email format'
    if (!password) errs.password = 'Password is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const data = await authApi.login({ email, password })
      setAuth(data.user, data.accessToken)
      toast.success('Welcome back!')
    } catch (err: any) {
      toast.error(err.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      className="min-h-screen flex items-center justify-center px-4 bg-background"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-500" />
            </div>
          </div>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Sign in to your PRD Forge account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-9"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
            </div>
            <Button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sign In
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <button onClick={() => onNavigate('register')} className="text-amber-600 dark:text-amber-500 hover:underline font-medium">
              Sign up
            </button>
          </p>
        </CardFooter>
      </Card>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// REGISTER PAGE
// ═══════════════════════════════════════════════════════════════════════

function RegisterPage({ onNavigate }: { onNavigate: (v: AppView) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const { setAuth } = useAuthStore()

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Name is required'
    if (!email.trim()) errs.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = 'Invalid email format'
    if (!password) errs.password = 'Password is required'
    else if (password.length < 8) errs.password = 'Password must be at least 8 characters'
    if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const data = await authApi.register({ email, password, name })
      setAuth(data.user, data.accessToken)
      toast.success('Account created! Welcome to PRD Forge.')
    } catch (err: any) {
      toast.error(err.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      className="min-h-screen flex items-center justify-center px-4 py-12 bg-background"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-amber-600 dark:text-amber-500" />
            </div>
          </div>
          <CardTitle className="text-2xl">Create an account</CardTitle>
          <CardDescription>Start generating PRDs with AI today</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="name"
                  placeholder="Jane Smith"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-9"
                />
              </div>
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reg-password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 pr-9"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-9"
                />
              </div>
              {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
            </div>
            <Button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </form>
        </CardContent>
        <CardFooter className="justify-center">
          <p className="text-sm text-muted-foreground">
            Already have an account?{' '}
            <button onClick={() => onNavigate('login')} className="text-amber-600 dark:text-amber-500 hover:underline font-medium">
              Sign in
            </button>
          </p>
        </CardFooter>
      </Card>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// APP SIDEBAR
// ═══════════════════════════════════════════════════════════════════════

function AppSidebar({
  nav, onNav, user, onLogout
}: {
  nav: SidebarNav
  onNav: (n: SidebarNav) => void
  user: { name: string | null; email: string; role: string } | null
  onLogout: () => void
}) {
  const navItems: { id: SidebarNav; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'skills', label: 'Skills', icon: Wrench },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 h-16 border-b border-border flex-shrink-0">
        <Sparkles className="h-6 w-6 text-amber-500" />
        <span className="font-bold text-lg">PRD Forge</span>
      </div>

      {/* Nav */}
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

      {/* User */}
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

// ═══════════════════════════════════════════════════════════════════════
// DASHBOARD VIEW
// ═══════════════════════════════════════════════════════════════════════

function DashboardView({
  onNewProject, onSelectProject, newProjectOpen, onNewProjectOpenChange
}: {
  onNewProject: () => void
  onSelectProject: (id: string) => void
  newProjectOpen: boolean
  onNewProjectOpenChange: (open: boolean) => void
}) {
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
      projectsApi.create({ workspaceId: 'default', name: data.name, description: data.description, mode: data.mode as any }),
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
      value: stats?.totalRuns ? `${Math.round((stats.completedRuns / stats.totalRuns) * 100)}%` : '—',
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
      {/* Header */}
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

      {/* Stats */}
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

      {/* Recent Projects */}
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

      {/* New Project Dialog */}
      <NewProjectDialog
        open={newProjectOpen}
        onOpenChange={onNewProjectOpenChange}
        onSubmit={(data) => createProject.mutate(data)}
        loading={createProject.isPending}
      />
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// NEW PROJECT DIALOG
// ═══════════════════════════════════════════════════════════════════════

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

// ═══════════════════════════════════════════════════════════════════════
// PROJECT DETAIL VIEW
// ═══════════════════════════════════════════════════════════════════════

function ProjectDetailView({
  projectId, onBack
}: {
  projectId: string
  onBack: () => void
}) {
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
      {/* Header */}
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

      {/* Tabs */}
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

// ═══════════════════════════════════════════════════════════════════════
// CHAT TAB
// ═══════════════════════════════════════════════════════════════════════

function ChatTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['messages', projectId],
    queryFn: () => chatApi.getMessages(projectId),
  })

  const sendMessage = useMutation({
    mutationFn: (msg: string) => chatApi.send(projectId, { message: msg }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
      setMessage('')
      if (textareaRef.current) textareaRef.current.style.height = 'auto'
    },
    onError: (err: any) => toast.error(err.message || 'Failed to send message'),
  })

  const generatePrd = useMutation({
    mutationFn: () => chatApi.generatePrd(projectId),
    onMutate: () => setIsGenerating(true),
    onSuccess: () => {
      setIsGenerating(false)
      queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
      queryClient.invalidateQueries({ queryKey: ['prd-versions', projectId] })
      toast.success('PRD generated successfully!')
    },
    onError: (err: any) => {
      setIsGenerating(false)
      toast.error(err.message || 'Failed to generate PRD')
    },
  })

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isSending, isGenerating])

  const handleSend = () => {
    const trimmed = message.trim()
    if (!trimmed || isSending) return
    setIsSending(true)
    sendMessage.mutate(trimmed, {
      onSettled: () => setIsSending(false),
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const canGeneratePrd = messages.filter((m) => m.role === 'user').length >= 2

  return (
    <Card className="overflow-hidden">
      {/* Messages */}
      <div ref={scrollRef} className="h-[500px] overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
        {messagesLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className={`flex gap-3 ${i % 2 === 0 ? 'justify-end' : ''}`}>
                <Skeleton className="h-16 w-64 max-w-[80%] rounded-2xl" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Bot className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Start a conversation</h3>
            <p className="text-muted-foreground text-sm max-w-md">
              Describe your product idea and the AI will ask targeted questions to understand your requirements.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
            >
              {msg.role === 'assistant' && (
                <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
                  <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-amber-600 text-white rounded-br-md'
                    : 'bg-muted rounded-bl-md'
                }`}
              >
                <div className="whitespace-pre-wrap">{msg.content}</div>
                <p className={`text-[10px] mt-1.5 ${msg.role === 'user' ? 'text-amber-100' : 'text-muted-foreground'}`}>
                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </motion.div>
          ))
        )}

        {/* Typing indicator */}
        {(isSending || isGenerating) && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
              <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5 items-center h-4">
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-1" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-2" />
                <div className="h-2 w-2 rounded-full bg-muted-foreground/50 typing-dot-3" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Generate PRD CTA */}
      {canGeneratePrd && !isGenerating && (
        <div className="px-4 sm:px-6 py-3 border-t border-border bg-amber-500/5">
          <div className="flex items-center justify-between max-w-6xl mx-auto">
            <p className="text-sm text-muted-foreground">
              You&apos;ve shared enough context. Ready to generate your PRD?
            </p>
            <Button
              size="sm"
              onClick={() => generatePrd.mutate()}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Generate PRD
            </Button>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-t border-border p-4">
        <div className="flex gap-3 items-end">
          <div className="flex-1 relative">
            <Textarea
              ref={textareaRef}
              placeholder="Describe your product idea..."
              value={message}
              onChange={(e) => {
                setMessage(e.target.value)
                e.target.style.height = 'auto'
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
              }}
              onKeyDown={handleKeyDown}
              rows={1}
              className="resize-none min-h-[44px] max-h-[120px] pr-12"
            />
          </div>
          <Button
            size="icon"
            className="h-11 w-11 flex-shrink-0 bg-amber-600 hover:bg-amber-700 text-white"
            onClick={handleSend}
            disabled={!message.trim() || isSending}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// PRD DOCUMENT TAB
// ═══════════════════════════════════════════════════════════════════════

function PrdTab({ projectId }: { projectId: string }) {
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
      {/* PRD Header */}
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

      {/* Tech Stack Cards */}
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

      {/* DB Schema Table */}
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
                          {(col.constraints || col.key || []).join(', ') || '—'}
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

      {/* ERD Data */}
      {erdData && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Network className="h-4 w-4 text-amber-500" />
              Entity Relationship Diagram
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
              <Network className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">ERD visualization data available</p>
              <p className="text-xs text-muted-foreground mt-1">
                {Array.isArray(erdData.entities)
                  ? `${erdData.entities.length} entities, ${erdData.relationships?.length || 0} relationships`
                  : 'Structured relationship data detected'}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Full PRD Content */}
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

// ═══════════════════════════════════════════════════════════════════════
// VERSIONS TAB
// ═══════════════════════════════════════════════════════════════════════

function VersionsTab({ projectId }: { projectId: string }) {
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

      {/* Version Detail */}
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
          💡 Tip: Compare versions by clicking on each to view their content side by side.
        </p>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// PROJECT SETTINGS TAB
// ═══════════════════════════════════════════════════════════════════════

function ProjectSettingsTab({
  projectId, project, onBack
}: {
  projectId: string
  project: Project
  onBack: () => void
}) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description || '')
  const [mode, setMode] = useState<'non-coder' | 'developer'>(project.mode as any)

  const updateProject = useMutation({
    mutationFn: (data: Partial<Project>) => projectsApi.update(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project updated!')
    },
    onError: (err: any) => toast.error(err.message || 'Failed to update'),
  })

  const deleteProject = useMutation({
    mutationFn: () => projectsApi.delete(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project deleted')
      onBack()
    },
    onError: (err: any) => toast.error(err.message || 'Failed to delete'),
  })

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    updateProject.mutate({ name: name.trim(), description: description.trim() || undefined, mode })
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project Settings</CardTitle>
          <CardDescription>Update your project details and configuration.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Project Name</Label>
              <Input id="edit-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-desc">Description</Label>
              <Textarea
                id="edit-desc"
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
                  <SelectItem value="non-coder">Non-Coder</SelectItem>
                  <SelectItem value="developer">Developer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white"
              disabled={updateProject.isPending}
            >
              {updateProject.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
          <CardDescription>Permanently delete this project and all its data.</CardDescription>
        </CardHeader>
        <CardContent>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Project
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete &quot;{project.name}&quot;?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the project, all conversations, PRD versions, and agent run history.
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => deleteProject.mutate()}
                  className="bg-destructive text-white hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// SKILLS VIEW
// ═══════════════════════════════════════════════════════════════════════

function SkillsView() {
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
      {/* Header */}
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

      {/* Skills Grid */}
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

      {/* Skill Detail */}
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

      {/* Install Skill Dialog */}
      <InstallSkillDialog open={installOpen} onOpenChange={setInstallOpen} />
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// INSTALL SKILL DIALOG
// ═══════════════════════════════════════════════════════════════════════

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

// ═══════════════════════════════════════════════════════════════════════
// APP SETTINGS VIEW
// ═══════════════════════════════════════════════════════════════════════

function AppSettingsView({ onLogout }: { onLogout: () => void }) {
  const { theme, setTheme } = useTheme()
  const user = useAuthStore((s) => s.user)

  return (
    <motion.div
      className="p-4 sm:p-6 lg:p-8 max-w-2xl mx-auto w-full"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <h1 className="text-2xl sm:text-3xl font-bold mb-6">Settings</h1>

      <div className="space-y-6">
        {/* Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Profile</CardTitle>
            <CardDescription>Your account information.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="bg-amber-500/10 text-amber-600 dark:text-amber-500 text-lg font-medium">
                  {user?.name?.charAt(0)?.toUpperCase() || user?.email.charAt(0).toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold">{user?.name || 'User'}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <Badge variant="outline" className="mt-1 text-xs capitalize">{user?.role}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Theme */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
            <CardDescription>Customize how PRD Forge looks.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Label>Theme</Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'light', label: 'Light', icon: Sun },
                  { value: 'dark', label: 'Dark', icon: Moon },
                  { value: 'system', label: 'System', icon: Monitor },
                ].map((t) => (
                  <Button
                    key={t.value}
                    variant={theme === t.value ? 'default' : 'outline'}
                    className="justify-start gap-2 h-10"
                    onClick={() => setTheme(t.value)}
                  >
                    <t.icon className="h-4 w-4" />
                    {t.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Session</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" onClick={onLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
            <p className="text-xs text-muted-foreground">Signing out will clear your session and require you to sign in again.</p>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  )
}
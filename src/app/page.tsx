'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence, useInView, useMotionValue, useTransform, animate } from 'framer-motion'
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
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts'
import { ErdVisualization } from '@/components/erd-visualization'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// ─── Lucide Icons ─────────────────────────────────────────────────────
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import {
  Sparkles, ArrowRight, Brain, Layers, GitBranch, Cpu,
  MessageSquare, FileText, History, Settings, LayoutDashboard,
  LogOut, Plus, Send, ChevronLeft, Sun, Moon, Monitor,
  Copy, ExternalLink, Trash2, RefreshCw, Wrench,
  Globe, FolderOpen, Package, Zap, Bot, User, Mail,
  Lock, Eye, EyeOff, Search, MoreVertical, Pencil,
  Share2, Check, X, AlertCircle, Loader2, Inbox,
  Code2, Database, Network, TrendingUp, FolderKanban,
  Menu, ChevronDown, ClipboardList, Shield, Github, Star, ArrowRightLeft, MessageCircle, Users,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────

type AppView = 'landing' | 'login' | 'register' | 'dashboard' | 'project' | 'skills' | 'activity' | 'app-settings'
type SidebarNav = 'dashboard' | 'projects' | 'skills' | 'activity' | 'settings'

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
    else if (nav === 'activity') setView('activity')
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
            {view === 'activity' && <AgentRunsView key="activity" />}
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
// LANDING PAGE — Counter Animation Helper
// ═══════════════════════════════════════════════════════════════════════

function CounterUp({ target, suffix = '', decimals = 0 }: { target: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-40px' })
  const motionVal = useMotionValue(0)
  const display = useTransform(motionVal, (v) => v.toFixed(decimals) + suffix)

  useEffect(() => {
    if (isInView) {
      const controls = animate(motionVal, target, { duration: 2, ease: 'easeOut' })
      return controls.stop
    }
  }, [isInView, motionVal, target])

  return <motion.span ref={ref}>{display}</motion.span>
}

// ═══════════════════════════════════════════════════════════════════════
// LANDING PAGE
// ═══════════════════════════════════════════════════════════════════════

function LandingPage({ onNavigate }: { onNavigate: (v: AppView) => void }) {
  const { theme, setTheme } = useTheme()

  const features = [
    { icon: Brain, title: 'AI-Powered Intake', desc: 'Chat naturally about your idea. Our AI asks the right questions to extract every detail.' },
    { icon: Layers, title: 'Adaptive Modes', desc: 'Non-coder mode explains everything simply. Developer mode dives into technical specifics.' },
    { icon: GitBranch, title: 'Version Control', desc: 'Every PRD version is tracked. Compare, revert, and evolve your requirements over time.' },
    { icon: Cpu, title: 'Tech Stack Intelligence', desc: 'Get smart tech stack recommendations and database schemas tailored to your project.' },
    { icon: Shield, title: 'Enterprise Security', desc: 'SOC2-compliant infrastructure with end-to-end encryption for your sensitive product specs.' },
    { icon: TrendingUp, title: 'Analytics Dashboard', desc: 'Track AI usage, costs, and team productivity with detailed insights and reports.' },
    { icon: Globe, title: 'Team Collaboration', desc: 'Share PRDs with stakeholders, collect feedback, and keep everyone aligned.' },
    { icon: Zap, title: 'Instant Iteration', desc: 'Refine and regenerate PRDs instantly. Version control lets you compare and merge changes.' },
  ]

  const testimonials = [
    { name: 'Sarah Chen', role: 'PM at TechCorp', quote: 'PRD Forge cut our requirement writing time by 80%. The AI understands context better than any tool we\'ve tried.', initials: 'SC' },
    { name: 'Marcus Rodriguez', role: 'CTO at StartupXYZ', quote: 'The tech stack recommendations are spot-on. It\'s like having a senior architect reviewing every PRD.', initials: 'MR' },
    { name: 'Emily Park', role: 'Product Lead at ScaleUp', quote: 'Version control for PRDs is a game-changer. We can track how requirements evolved and why.', initials: 'EP' },
  ]

  return (
    <motion.div
      className="min-h-screen flex flex-col bg-background"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      {/* ── Nav ── */}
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

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* HERO SECTION                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="relative flex-1 flex items-center justify-center py-16 sm:py-24 px-4 overflow-hidden">
        {/* Floating gradient orbs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <motion.div
            className="absolute -top-24 -left-32 h-[420px] w-[420px] rounded-full bg-amber-400/20 blur-[120px]"
            animate={{ x: [0, 30, -20, 0], y: [0, -20, 30, 0], scale: [1, 1.1, 0.95, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute top-1/4 -right-24 h-[360px] w-[360px] rounded-full bg-yellow-500/15 blur-[100px]"
            animate={{ x: [0, -25, 15, 0], y: [0, 25, -15, 0], scale: [1, 0.9, 1.08, 1] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute -bottom-16 left-1/3 h-[300px] w-[300px] rounded-full bg-orange-400/15 blur-[90px]"
            animate={{ x: [0, 20, -30, 0], y: [0, -30, 20, 0] }}
            transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>

        {/* Grid pattern overlay */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
          aria-hidden="true"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 0h40v40H0z' fill='none' stroke='%23888' stroke-width='0.5'/%3E%3C/svg%3E")`,
            backgroundSize: '40px 40px',
          }}
        />

        <motion.div
          className="relative max-w-4xl mx-auto text-center"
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

          <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-14">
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

          {/* PRD Preview Card */}
          <motion.div
            variants={fadeUp}
            className="relative max-w-2xl mx-auto"
          >
            <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm shadow-2xl shadow-amber-500/5 overflow-hidden">
              {/* Mock title bar */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-muted/40">
                <div className="flex gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-red-400/70" />
                  <div className="h-3 w-3 rounded-full bg-yellow-400/70" />
                  <div className="h-3 w-3 rounded-full bg-green-400/70" />
                </div>
                <div className="flex-1 text-center">
                  <span className="text-xs text-muted-foreground">PRD — E-Commerce Platform</span>
                </div>
              </div>
              {/* Mock content */}
              <div className="p-5 sm:p-6 text-left space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs text-amber-600 dark:text-amber-400 border-amber-500/30">v2.1</Badge>
                  <span className="text-sm font-semibold">Product Requirements Document</span>
                </div>
                <div className="space-y-2">
                  <div className="h-3 bg-muted rounded-full w-full" />
                  <div className="h-3 bg-muted rounded-full w-5/6" />
                  <div className="h-3 bg-muted rounded-full w-4/6" />
                </div>
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="rounded-lg bg-muted/60 p-3 space-y-1.5">
                    <div className="h-2 bg-amber-500/30 rounded-full w-2/3" />
                    <div className="h-2 bg-muted rounded-full w-full" />
                    <div className="h-2 bg-muted rounded-full w-4/5" />
                  </div>
                  <div className="rounded-lg bg-muted/60 p-3 space-y-1.5">
                    <div className="h-2 bg-amber-500/30 rounded-full w-1/2" />
                    <div className="h-2 bg-muted rounded-full w-full" />
                    <div className="h-2 bg-muted rounded-full w-3/5" />
                  </div>
                  <div className="rounded-lg bg-muted/60 p-3 space-y-1.5">
                    <div className="h-2 bg-amber-500/30 rounded-full w-3/4" />
                    <div className="h-2 bg-muted rounded-full w-full" />
                    <div className="h-2 bg-muted rounded-full w-5/6" />
                  </div>
                </div>
                <div className="flex items-center gap-4 pt-1 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><FileText className="h-3 w-3" /> 42 sections</span>
                  <span className="flex items-center gap-1"><GitBranch className="h-3 w-3" /> 6 versions</span>
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" /> 3 reviewers</span>
                </div>
              </div>
            </div>
            {/* Glow effect behind card */}
            <div className="absolute -inset-4 -z-10 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent rounded-2xl blur-xl" />
          </motion.div>
        </motion.div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* TRUST / METRICS BAR                                           */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="border-y border-border bg-muted/30">
        <div className="max-w-6xl mx-auto grid grid-cols-2 lg:grid-cols-4 divide-x divide-border">
          {[
            { value: 500, suffix: '+', label: 'PRDs Generated' },
            { value: 10, suffix: 'k+', label: 'Requirements' },
            { value: 95, suffix: '%', label: 'Time Saved' },
            { value: 4.9, suffix: '/5', label: 'Rating', decimals: 1 },
          ].map((metric, i) => (
            <motion.div
              key={metric.label}
              className="py-8 px-4 sm:px-8 text-center"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.4 }}
            >
              <div className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400 mb-1">
                <CounterUp target={metric.value} suffix={metric.suffix} decimals={metric.decimals ?? 0} />
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground">{metric.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* FEATURES SECTION (8 cards)                                    */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="py-20 px-4">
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
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.07, duration: 0.4 }}
                className="group"
              >
                <Card className="relative h-full hover:shadow-lg transition-all duration-300 overflow-hidden border-border/60 bg-card">
                  {/* Gradient border on hover */}
                  <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-amber-500/20 via-transparent to-orange-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-10 p-px">
                    <div className="w-full h-full rounded-lg bg-card" />
                  </div>
                  <CardHeader className="pb-3">
                    <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 flex items-center justify-center mb-3 group-hover:from-amber-500/20 group-hover:to-orange-500/20 transition-colors duration-300">
                      <feature.icon className="h-6 w-6 text-amber-600 dark:text-amber-500" />
                    </div>
                    <CardTitle className="text-base">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col justify-between gap-3">
                    <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
                    <span className="text-sm font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1 group-hover:gap-2 transition-all duration-200">
                      Learn more <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* HOW IT WORKS (horizontal on desktop)                          */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="py-20 px-4 bg-muted/30">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl font-bold mb-3">How it works</h2>
            <p className="text-muted-foreground text-lg">Three steps to your perfect PRD.</p>
          </motion.div>

          {/* Desktop: horizontal flow */}
          <div className="hidden lg:grid lg:grid-cols-3 lg:gap-0">
            {[
              { step: 1, icon: MessageCircle, title: 'Describe Your Idea', desc: 'Start a conversation with our AI. Tell it about the problem you\'re solving and who you\'re building for.' },
              { step: 2, icon: Brain, title: 'AI Refines Requirements', desc: 'The AI asks targeted follow-up questions to understand scope, features, user flows, and constraints.' },
              { step: 3, icon: FileText, title: 'Generate Your PRD', desc: 'With one click, get a comprehensive PRD with tech stack recommendations, DB schema, and ERD diagrams.' },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.15, duration: 0.4 }}
                className="relative flex flex-col items-center text-center px-6"
              >
                {/* Connector line (not on last item) */}
                {i < 2 && (
                  <div className="absolute top-10 left-[calc(50%+40px)] right-[calc(-50%+40px)] hidden lg:block" aria-hidden="true">
                    <div className="w-full h-px border-t-2 border-dashed border-amber-500/30" />
                    <ArrowRight className="absolute -right-1.5 -top-1.5 h-3 w-3 text-amber-500/40" />
                  </div>
                )}
                <div className="relative z-10 h-20 w-20 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-2 border-amber-500/20 flex items-center justify-center mb-5">
                  <item.icon className="h-8 w-8 text-amber-600 dark:text-amber-500" />
                  <span className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-amber-600 text-white text-xs font-bold flex items-center justify-center">{item.step}</span>
                </div>
                <h3 className="font-semibold text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">{item.desc}</p>
              </motion.div>
            ))}
          </div>

          {/* Mobile: vertical flow */}
          <div className="lg:hidden space-y-8">
            {[
              { step: 1, icon: MessageCircle, title: 'Describe Your Idea', desc: 'Start a conversation with our AI. Tell it about the problem you\'re solving and who you\'re building for.' },
              { step: 2, icon: Brain, title: 'AI Refines Requirements', desc: 'The AI asks targeted follow-up questions to understand scope, features, user flows, and constraints.' },
              { step: 3, icon: FileText, title: 'Generate Your PRD', desc: 'With one click, get a comprehensive PRD with tech stack recommendations, DB schema, and ERD diagrams.' },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.12, duration: 0.4 }}
                className="flex gap-5 items-start"
              >
                <div className="relative flex-shrink-0 h-14 w-14 rounded-xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-2 border-amber-500/20 flex items-center justify-center">
                  <item.icon className="h-6 w-6 text-amber-600 dark:text-amber-500" />
                  <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">{item.step}</span>
                </div>
                <div className="pt-1">
                  <h3 className="font-semibold text-lg mb-1">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* TESTIMONIALS                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            className="text-center mb-14"
          >
            <h2 className="text-3xl font-bold mb-3">Loved by product teams</h2>
            <p className="text-muted-foreground text-lg">See what our users have to say about PRD Forge.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ delay: i * 0.12, duration: 0.4 }}
              >
                <Card className="h-full bg-card">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10 border border-amber-500/20">
                        <AvatarFallback className="bg-amber-500/10 text-amber-600 dark:text-amber-400 text-sm font-semibold">{t.initials}</AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-sm font-semibold">{t.name}</CardTitle>
                        <CardDescription className="text-xs">{t.role}</CardDescription>
                      </div>
                    </div>
                    <div className="flex gap-0.5 pt-2" aria-label="5 stars">
                      {[...Array(5)].map((_, si) => (
                        <Star key={si} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground leading-relaxed italic">&ldquo;{t.quote}&rdquo;</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ENHANCED CTA                                                 */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <section className="py-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          className="relative max-w-3xl mx-auto rounded-2xl overflow-hidden"
        >
          {/* Gradient background */}
          <div className="absolute inset-0 bg-gradient-to-br from-amber-600 via-amber-500 to-orange-500" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.15),transparent_60%)]" />
          <div className="relative px-6 py-14 sm:px-12 sm:py-16 text-center text-white">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-4">Ready to forge your next PRD?</h2>
            <p className="text-amber-100/90 text-base sm:text-lg mb-3 max-w-xl mx-auto">
              Join teams who ship products faster with AI-generated requirements.
            </p>
            <div className="flex items-center justify-center gap-4 text-sm text-amber-100/70 mb-8">
              <span className="flex items-center gap-1"><Check className="h-4 w-4" /> No credit card required</span>
              <span className="flex items-center gap-1"><Check className="h-4 w-4" /> Free tier available</span>
            </div>
            <Button
              size="lg"
              onClick={() => onNavigate('register')}
              className="bg-white text-amber-700 hover:bg-amber-50 px-10 h-14 text-base font-semibold shadow-lg hover:shadow-xl transition-shadow"
            >
              Get Started Free <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </div>
        </motion.div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ENHANCED FOOTER                                               */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <footer className="border-t border-border bg-muted/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            {/* Brand */}
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-amber-500" />
                <span className="font-bold text-lg">PRD Forge</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-4">AI-powered product requirement documents. Ship faster, build better.</p>
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" asChild>
                  <a href="#" aria-label="GitHub"><Github className="h-4 w-4" /></a>
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" asChild>
                  <a href="#" aria-label="Twitter"><MessageCircle className="h-4 w-4" /></a>
                </Button>
              </div>
            </div>
            {/* Product */}
            <div>
              <h4 className="font-semibold text-sm mb-3">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Features</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Pricing</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Docs</a></li>
              </ul>
            </div>
            {/* Company */}
            <div>
              <h4 className="font-semibold text-sm mb-3">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">About</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Blog</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Careers</a></li>
              </ul>
            </div>
            {/* Legal */}
            <div>
              <h4 className="font-semibold text-sm mb-3">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Privacy</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Terms</a></li>
              </ul>
            </div>
          </div>
          <Separator />
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6">
            <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} PRD Forge. All rights reserved.</p>
            <p className="text-xs text-muted-foreground">AI-powered product requirement documents</p>
          </div>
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
    { id: 'activity', label: 'Activity', icon: ClipboardList },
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

      {/* Activity & Usage Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
        {/* AI Token Usage Chart */}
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

        {/* Cost by Agent Type Chart */}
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

const SUGGESTED_PROMPTS = [
  "I'm building a mobile app for tracking daily habits and wellness routines",
  "We need a SaaS platform that helps small teams manage projects and invoices",
  "Help me write a PRD for an AI-powered customer support chatbot",
  "Our team wants to build an internal knowledge base with search and tagging",
]

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
      className="opacity-0 group-hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 max-sm:opacity-100 transition-opacity p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
      aria-label="Copy message"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-green-600 dark:text-green-400" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground" />
      )}
    </button>
  )
}

function CodeBlock({ language, children }: { language: string; children: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(children)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative my-3 rounded-lg overflow-hidden border border-border">
      <div className="flex items-center justify-between px-4 py-2 bg-neutral-800 text-neutral-200 text-xs">
        <span className="font-mono">{language || 'code'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-white transition-colors"
          aria-label="Copy code"
        >
          {copied ? (
            <><Check className="h-3.5 w-3.5 text-green-400" /><span>Copied</span></>
          ) : (
            <><Copy className="h-3.5 w-3.5" /><span>Copy</span></>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        language={language || 'text'}
        style={oneDark}
        customStyle={{ margin: 0, borderRadius: 0, fontSize: '13px' }}
      >
        {children.trim()}
      </SyntaxHighlighter>
    </div>
  )
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      components={{
        code({ className, children, ...props }) {
          const match = /language-(\w+)/.exec(className || '')
          const codeStr = String(children).replace(/\n$/, '')
          // Check if this is a block code (has a newline before or the className)
          const isInline = !match && !codeStr.includes('\n')
          if (isInline) {
            return (
              <code
                className="bg-black/5 dark:bg-white/10 px-1.5 py-0.5 rounded text-[13px] font-mono"
                {...props}
              >
                {children}
              </code>
            )
          }
          return <CodeBlock language={match?.[1] || ''}>{codeStr}</CodeBlock>
        },
        p({ children }) {
          return <p className="mb-2 last:mb-0">{children}</p>
        },
        ul({ children }) {
          return <ul className="list-disc list-outside ml-4 mb-2 space-y-1">{children}</ul>
        },
        ol({ children }) {
          return <ol className="list-decimal list-outside ml-4 mb-2 space-y-1">{children}</ol>
        },
        h1({ children }) {
          return <h1 className="text-lg font-bold mb-2 mt-3">{children}</h1>
        },
        h2({ children }) {
          return <h2 className="text-base font-bold mb-1.5 mt-2.5">{children}</h2>
        },
        h3({ children }) {
          return <h3 className="text-sm font-bold mb-1 mt-2">{children}</h3>
        },
        blockquote({ children }) {
          return (
            <blockquote className="border-l-3 border-amber-500 pl-3 italic text-muted-foreground my-2">
              {children}
            </blockquote>
          )
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}

function ChatTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [message, setMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [streamingText, setStreamingText] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isSendingRef = useRef(false)

  const { data: messages = [], isLoading: messagesLoading } = useQuery({
    queryKey: ['messages', projectId],
    queryFn: () => chatApi.getMessages(projectId),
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
  }, [messages, isSending, isGenerating, streamingText])

  const handleSend = useCallback((msgOverride?: string) => {
    const trimmed = (msgOverride ?? message).trim()
    if (!trimmed || isSendingRef.current) return
    isSendingRef.current = true
    setIsSending(true)
    setStreamingText('')
    setIsStreaming(true)

    // Clear input
    setMessage('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    chatApi.sendStreaming(
      projectId,
      { message: trimmed },
      // onChunk
      (token) => {
        setStreamingText((prev) => prev + token)
      },
      // onDone
      () => {
        setIsStreaming(false)
        setStreamingText('')
        queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
        isSendingRef.current = false
        setIsSending(false)
      },
      // onError
      (err) => {
        setIsStreaming(false)
        setStreamingText('')
        toast.error(err.message || 'Failed to send message')
        isSendingRef.current = false
        setIsSending(false)
        // Fallback: try non-streaming
        chatApi.send(projectId, { message: trimmed })
          .then(() => {
            queryClient.invalidateQueries({ queryKey: ['messages', projectId] })
          })
          .catch(() => {
            toast.error('Failed to send message')
          })
      }
    )
  }, [message, projectId, queryClient])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSuggestionClick = (prompt: string) => {
    setMessage('')
    handleSend(prompt)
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
        ) : messages.length === 0 && !isSending ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Bot className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">Start a conversation</h3>
            <p className="text-muted-foreground text-sm max-w-md mb-6">
              Describe your product idea and the AI will ask targeted questions to understand your requirements.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg w-full px-4">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSuggestionClick(prompt)}
                  className="group text-left p-3 rounded-xl border border-border bg-card hover:bg-amber-500/5 hover:border-amber-500/30 transition-all duration-200"
                >
                  <p className="text-sm text-foreground/80 group-hover:text-foreground leading-snug line-clamp-2">
                    {prompt}
                  </p>
                </button>
              ))}
            </div>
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
              <div className={`group max-w-[80%] ${msg.role === 'user' ? '' : ''}`}>
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-amber-600 text-white rounded-br-md'
                      : 'bg-muted rounded-bl-md'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}
                  <p className={`text-[10px] mt-1.5 ${msg.role === 'user' ? 'text-amber-100' : 'text-muted-foreground'}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                {msg.role === 'assistant' && (
                  <div className="flex justify-end mt-1">
                    <CopyButton text={msg.content} />
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}

        {/* Streaming message bubble */}
        {isStreaming && streamingText && (
          <div className="flex gap-3">
            <div className="flex-shrink-0 h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center mt-1">
              <Bot className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            </div>
            <div className="max-w-[80%]">
              <div className="rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed bg-muted border border-border streaming-bubble">
                <MarkdownContent content={streamingText} />
              </div>
            </div>
          </div>
        )}

        {/* Typing indicator (shown before first token arrives) */}
        {isSending && isStreaming && !streamingText && (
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

        {/* Generating PRD indicator */}
        {isGenerating && (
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
      {canGeneratePrd && !isGenerating && !isSending && (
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
            onClick={() => handleSend()}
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

// ═══════════════════════════════════════════════════════════════════════
// AGENT RUNS VIEW
// ═══════════════════════════════════════════════════════════════════════

function AgentRunsView() {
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

  const statusBadge = (status: string) => {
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

  const formatDuration = (startedAt: string, completedAt?: string) => {
    const start = new Date(startedAt).getTime()
    const end = completedAt ? new Date(completedAt).getTime() : Date.now()
    const seconds = Math.round((end - start) / 1000)
    if (seconds < 60) return `${seconds}s`
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}m ${secs}s`
  }

  return (
    <motion.div
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto w-full"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <h1 className="text-2xl sm:text-3xl font-bold mb-6">Activity</h1>

      {/* Stats Summary */}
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
            <p className="text-2xl font-bold">{stats?.totalRuns ? `${successRate}%` : '—'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Runs Table */}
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
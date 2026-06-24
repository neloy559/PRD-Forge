'use client'

import { motion } from 'framer-motion'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { CounterUp } from '@/components/common/CounterUp'
import type { AppView } from '@/lib/app-types'
import { pageVariants, staggerContainer, fadeUp } from '@/lib/animations'
import {
  Sparkles, ArrowRight, Brain, Layers, GitBranch, Cpu,
  FileText, Shield, TrendingUp, Globe, Zap,
  Sun, Moon, MessageCircle, Users, Star, Check, Github,
} from 'lucide-react'

interface LandingPageProps {
  onNavigate: (v: AppView) => void
}

export function LandingPage({ onNavigate }: LandingPageProps) {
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

      <section className="relative flex-1 flex items-center justify-center py-16 sm:py-24 px-4 overflow-hidden">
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

          <motion.div variants={fadeUp} className="relative max-w-2xl mx-auto">
            <div className="rounded-xl border border-border bg-card/80 backdrop-blur-sm shadow-2xl shadow-amber-500/5 overflow-hidden">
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
            <div className="absolute -inset-4 -z-10 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent rounded-2xl blur-xl" />
          </motion.div>
        </motion.div>
      </section>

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

      <section className="py-20 px-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          className="relative max-w-3xl mx-auto rounded-2xl overflow-hidden"
        >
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

      <footer className="border-t border-border bg-muted/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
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
            <div>
              <h4 className="font-semibold text-sm mb-3">Product</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Features</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Pricing</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Docs</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">About</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Blog</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Careers</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Legal</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Privacy</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Terms</a></li>
              </ul>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6">
            <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} PRD Forge. All rights reserved.</p>
            <p className="text-xs text-muted-foreground">AI-powered product requirement documents</p>
          </div>
        </div>
      </footer>
    </motion.div>
  )
}
'use client'

import { motion } from 'framer-motion'
import { useTheme } from 'next-themes'
import { useAuthStore } from '@/store/auth-store'
import { pageVariants } from '@/lib/animations'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Sun, Moon, Monitor, LogOut } from 'lucide-react'

interface AppSettingsViewProps {
  onLogout: () => void
}

export function AppSettingsView({ onLogout }: AppSettingsViewProps) {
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
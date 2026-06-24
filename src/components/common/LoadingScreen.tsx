'use client'

import { Sparkles } from 'lucide-react'

export function LoadingScreen() {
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
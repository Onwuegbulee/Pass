'use client'

import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

const OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
] as const

const subscribe = () => () => {}

function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}

export function useThemeSwitch() {
  const { theme, setTheme, resolvedTheme } = useTheme()

  function switchTo(next: string) {
    const root = document.documentElement
    root.classList.add('theme-switching')
    setTheme(next)
    window.setTimeout(() => root.classList.remove('theme-switching'), 260)
  }

  return { theme, resolvedTheme, switchTo }
}

/** Segmented Light / Dark / System control. */
export function ThemeSwitcher({ className, compact }: { className?: string; compact?: boolean }) {
  const mounted = useMounted()
  const { theme, switchTo } = useThemeSwitch()
  const current = mounted ? theme : undefined

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={cn('flex items-center rounded-lg border border-border bg-tonal p-0.5', className)}
    >
      {OPTIONS.map((o) => {
        const Icon = o.icon
        const active = current === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={active}
            title={`${o.label} theme`}
            onClick={() => switchTo(o.id)}
            className={cn(
              'flex h-7 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors',
              compact ? 'w-7' : 'flex-1 px-2.5',
              active
                ? 'bg-surface text-foreground shadow-soft ring-1 ring-border'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" strokeWidth={1.9} />
            <span className={cn(compact && 'sr-only')}>{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import { allNavItems } from '@/lib/navigation'
import { AppSidebar } from './app-sidebar'
import { AppHeader, type Crumb } from './app-header'

/**
 * Shared PASS Operations application shell. Syncs active sidebar state with the current
 * Next.js App Router pathname while keeping desktop rail collapse and mobile drawer smooth.
 */
export function AppShell({
  children,
  pageId,
  crumbs,
}: {
  children: ReactNode
  pageId?: string
  crumbs?: Crumb[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const gPressedRef = useRef(false)

  const matched =
    allNavItems.find((n) => (n.href === '/' ? pathname === '/' : pathname.startsWith(n.href))) ??
    allNavItems.find((n) => n.id === pageId) ??
    allNavItems[0]

  const activeId = matched.id

  function navigate(id: string) {
    const target = allNavItems.find((n) => n.id === id)
    if (!target) return
    if (pathname !== target.href) {
      router.push(target.href)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    let timer: number | undefined
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      if (editing) return

      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        router.push('/settings')
        return
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'g') {
        gPressedRef.current = true
        window.clearTimeout(timer)
        timer = window.setTimeout(() => {
          gPressedRef.current = false
        }, 800)
        return
      }
      if (gPressedRef.current && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        gPressedRef.current = false
        router.push('/')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(timer)
    }
  }, [router])

  return (
    <div className="min-h-dvh bg-background">
      <AppSidebar
        activeId={activeId}
        onNavigate={navigate}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-300 ease-out',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[248px]',
        )}
      >
        <AppHeader
          crumbs={crumbs ?? [{ label: matched.group }, { label: matched.label }]}
          onOpenMobileNav={() => setMobileOpen(true)}
          onNavigate={navigate}
        />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  )
}

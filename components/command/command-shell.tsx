'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CreditCard,
  Globe,
  Inbox,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  ServerCog,
  Settings,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react'
import { PassLogo } from '@/components/layout/pass-logo'
import { ThemeSwitcher } from '@/components/theme/theme-switcher'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { CommandProvider, useCommand } from './command-provider'

export const COMMAND_NAV = [
  { id: 'overview', label: 'Overview', href: '/superadmin/dashboard', icon: LayoutGrid },
  { id: 'organisations', label: 'Organisations', href: '/superadmin/organisations', icon: Building2 },
  { id: 'events', label: 'Events', href: '/superadmin/events', icon: CalendarDays },
  { id: 'event-accounts', label: 'Event Accounts', href: '/superadmin/event-accounts', icon: KeyRound },
  { id: 'operations', label: 'Operations Management', href: '/superadmin/operations', icon: ServerCog },
  { id: 'finance', label: 'Finance', href: '/superadmin/finance', icon: Wallet },
  { id: 'payments', label: 'Payments', href: '/superadmin/payments', icon: CreditCard },
  { id: 'enquiries', label: 'Enquiries', href: '/superadmin/enquiries', icon: Inbox },
  { id: 'reports', label: 'Reports & Analytics', href: '/superadmin/reports', icon: BarChart3 },
  { id: 'public-platform', label: 'Public Platform', href: '/superadmin/public-platform', icon: Globe },
  { id: 'audit', label: 'Audit & Security', href: '/superadmin/audit', icon: ShieldCheck },
  { id: 'monitoring', label: 'System Monitoring', href: '/superadmin/monitoring', icon: Activity },
  { id: 'settings', label: 'Settings', href: '/superadmin/settings', icon: Settings },
] as const

function CommandShellInner({
  children,
  title,
}: {
  children: ReactNode
  title?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { data, loading, error, logout, refresh } = useCommand()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const activeNav =
    COMMAND_NAV.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ??
    COMMAND_NAV[0]

  const unreadCount = data?.notifications.filter((n) => !n.read).length ?? 0
  const initials = data?.superAdmin?.fullName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'SA'

  async function markAllRead() {
    await fetch('/api/command/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markNotificationsRead: true }),
    })
    refresh()
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    if (!q) return
    router.push(`/superadmin/events?q=${encodeURIComponent(q)}`)
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Mobile Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
        className={cn(
          'fixed inset-0 z-40 bg-foreground/25 backdrop-blur-[2px] transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      {/* Sidebar (~250px light white default) */}
      <aside
        aria-label="PASS Command Navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar transition-[width,transform] duration-300 ease-out',
          'w-[256px] lg:translate-x-0',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[250px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div
          className={cn(
            'flex h-[68px] shrink-0 items-center justify-between border-b border-sidebar-border px-5',
            collapsed && 'lg:justify-center lg:px-0',
          )}
        >
          <Link href="/superadmin/dashboard" className={cn(collapsed && 'lg:hidden')}>
            <PassLogo subtitle="Command" />
          </Link>
          <Link href="/superadmin/dashboard" className={cn('hidden', collapsed && 'lg:block')}>
            <PassLogo collapsed subtitle="Command" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent lg:hidden"
          >
            <X className="size-4" />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          <p className={cn('mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-subtle', collapsed && 'lg:sr-only')}>
            PASS Command
          </p>
          <ul className="flex flex-col gap-0.5">
            {COMMAND_NAV.map((item) => {
              const Icon = item.icon
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              const badge =
                item.id === 'enquiries'
                  ? data?.enquiries.filter((e) => e.status === 'New').length || undefined
                  : item.id === 'event-accounts'
                    ? data?.eventAccounts.filter((a) => a.status === 'Suspended').length || undefined
                    : undefined

              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium transition-colors',
                      active
                        ? 'bg-lime/25 text-foreground dark:bg-lime/15'
                        : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground',
                      collapsed && 'lg:justify-center lg:px-0',
                    )}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand-ink dark:bg-lime"
                      />
                    )}
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        active ? 'text-brand-ink dark:text-lime' : 'text-muted-foreground group-hover:text-foreground',
                      )}
                      strokeWidth={1.75}
                    />
                    <span className={cn('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
                    {badge ? (
                      <span
                        className={cn(
                          'ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1.5 text-[11px] font-bold text-on-lime tabular',
                          collapsed && 'lg:absolute lg:right-2 lg:top-1 lg:h-2 lg:min-w-2 lg:p-0 lg:text-[0px]',
                        )}
                      >
                        {badge}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-sidebar-border p-3">
          <ThemeSwitcher className={cn('mb-2', collapsed && 'lg:hidden')} />
          <ThemeSwitcher compact className={cn('mx-auto mb-2 hidden w-fit flex-col', collapsed && 'lg:flex')} />
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className={cn(
              'mb-2 hidden h-8 w-full items-center gap-3 rounded-md px-3 text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-foreground lg:flex',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            <span className={cn(collapsed && 'lg:sr-only')}>
              {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </span>
          </button>
          <button
            type="button"
            onClick={logout}
            className={cn(
              'flex h-8 w-full items-center gap-3 rounded-md px-3 text-xs font-medium text-error hover:bg-error/10',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            <LogOut className="size-4" />
            <span className={cn(collapsed && 'lg:sr-only')}>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-300 ease-out',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[250px]',
        )}
      >
        <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur-md md:px-7">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-tonal lg:hidden"
          >
            <Menu className="size-5" />
            <span className="sr-only">Open navigation</span>
          </button>

          <nav aria-label="Breadcrumb" className="hidden min-w-0 shrink md:block">
            <ol className="flex items-center gap-1.5 text-[13px]">
              <li>
                <Link href="/superadmin/dashboard" className="text-muted-foreground hover:text-foreground">
                  PASS Command
                </Link>
              </li>
              <ChevronRight className="size-3.5 text-subtle" />
              <li className="truncate font-semibold text-foreground">{title ?? activeNav.label}</li>
            </ol>
          </nav>

          <form onSubmit={handleSearchSubmit} className="relative mx-auto hidden w-full max-w-sm sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, IDs, clients…"
              className="h-9 w-full rounded-lg border border-border bg-tonal pl-9 pr-3 text-[13px] outline-none placeholder:text-subtle focus:border-brand focus:bg-surface"
            />
          </form>

          <div className="ml-auto flex items-center gap-1.5">
            <Popover>
              <PopoverTrigger className="relative flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-tonal hover:text-foreground">
                <Bell className="size-[18px]" strokeWidth={1.75} />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 size-2 rounded-full bg-brand-ink ring-2 ring-surface dark:bg-lime" />
                )}
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <p className="font-display text-sm font-bold">Notifications</p>
                  <button
                    type="button"
                    onClick={markAllRead}
                    disabled={unreadCount === 0}
                    className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    Mark all read
                  </button>
                </div>
                <ul className="max-h-72 overflow-y-auto p-1.5">
                  {(data?.notifications ?? []).map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.href || '/superadmin/dashboard'}
                        className="flex gap-2.5 rounded-lg px-2.5 py-2 hover:bg-tonal"
                      >
                        <span className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand-ink dark:bg-lime')} />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground">{n.title}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{n.body}</p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-tonal">
                <span className="flex size-8 items-center justify-center rounded-full bg-lime font-display text-xs font-extrabold text-on-lime">
                  {initials}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-semibold leading-none text-foreground">
                    {data?.superAdmin?.fullName ?? 'Super Admin'}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-none text-muted-foreground">
                    {data?.superAdmin?.role ?? 'Platform Owner'}
                  </span>
                </span>
                <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <p className="text-xs font-semibold text-foreground">{data?.superAdmin?.fullName}</p>
                    <p className="text-[11px] font-normal text-muted-foreground">{data?.superAdmin?.email}</p>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5">
                  <ThemeSwitcher />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push('/superadmin/profile')}>
                  <User /> Super Admin Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push('/superadmin/settings')}>
                  <Settings /> Platform Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={logout}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-7 xl:p-8">
          {loading && !data ? (
            <div className="mx-auto flex max-w-[1440px] flex-col gap-5">
              <div className="h-12 w-72 animate-pulse rounded-xl bg-tonal" />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-2xl border border-border bg-surface" />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
            </div>
          ) : error && !data ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-error/30 bg-surface p-6 text-center">
              <p className="font-display text-lg font-bold text-error">{error}</p>
              <button type="button" onClick={refresh} className="mt-4 h-9 rounded-lg bg-lime px-4 text-xs font-semibold text-on-lime">
                Retry
              </button>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1440px]">{children}</div>
          )}
        </main>
      </div>
    </div>
  )
}

export function CommandShell({
  children,
  title,
}: {
  children: ReactNode
  title?: string
}) {
  return (
    <CommandProvider>
      <CommandShellInner title={title}>{children}</CommandShellInner>
    </CommandProvider>
  )
}

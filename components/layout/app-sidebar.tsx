'use client'

import { ChevronsLeft, ChevronsRight, LogOut, Settings, User, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { navGroups } from '@/lib/navigation'
import { currentUser } from '@/lib/data'
import { PassLogo } from './pass-logo'
import { ThemeSwitcher } from '@/components/theme/theme-switcher'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface AppSidebarProps {
  activeId: string
  onNavigate: (id: string) => void
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

export function AppSidebar({
  activeId,
  onNavigate,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps) {
  return (
    <>
      <div
        aria-hidden="true"
        onClick={onCloseMobile}
        className={cn(
          'fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        aria-label="Primary"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar transition-[width,transform] duration-300 ease-out',
          'w-[264px] lg:translate-x-0',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[248px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5',
            collapsed && 'lg:justify-center lg:px-0',
          )}
        >
          <div className={cn(collapsed && 'lg:hidden')}>
            <PassLogo />
          </div>
          <div className={cn('hidden', collapsed && 'lg:block')}>
            <PassLogo collapsed />
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground lg:hidden"
          >
            <X className="size-4" />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-5">
            {navGroups.map((group) => (
              <li key={group.label}>
                <p
                  className={cn(
                    'mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-subtle',
                    collapsed && 'lg:sr-only',
                  )}
                >
                  {group.label}
                </p>
                <ul className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const active = item.id === activeId
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          title={collapsed ? item.label : undefined}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => {
                            onNavigate(item.id)
                            onCloseMobile()
                          }}
                          className={cn(
                            'group relative flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13.5px] font-medium transition-colors',
                            active
                              ? 'bg-sidebar-accent text-foreground'
                              : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground',
                            collapsed && 'lg:justify-center lg:px-0',
                          )}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-brand"
                            />
                          )}
                          <Icon
                            className={cn(
                              'size-4 shrink-0',
                              active ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground',
                            )}
                            strokeWidth={1.75}
                          />
                          <span className={cn('truncate', collapsed && 'lg:hidden')}>
                            {item.label}
                          </span>
                          {item.badge ? (
                            <span
                              className={cn(
                                'ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1.5 text-[11px] font-bold text-on-lime tabular',
                                collapsed && 'lg:absolute lg:right-2 lg:top-1 lg:h-2 lg:min-w-2 lg:bg-brand lg:p-0 lg:text-[0px]',
                              )}
                            >
                              {item.badge}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-sidebar-border p-3">
          <ThemeSwitcher className={cn('mb-2', collapsed && 'lg:hidden')} />
          <ThemeSwitcher compact className={cn('mx-auto mb-2 hidden w-fit flex-col', collapsed && 'lg:flex')} />
          <button
            type="button"
            onClick={onToggleCollapsed}
            className={cn(
              'mb-2 hidden h-8 w-full items-center gap-3 rounded-md px-3 text-[13px] text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground lg:flex',
              collapsed && 'lg:justify-center lg:px-0',
            )}
          >
            {collapsed ? (
              <ChevronsRight className="size-4" />
            ) : (
              <ChevronsLeft className="size-4" />
            )}
            <span className={cn(collapsed && 'lg:sr-only')}>
              {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            </span>
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger
              className={cn(
                'flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/60',
                collapsed && 'lg:justify-center',
              )}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-tonal font-display text-xs font-bold text-foreground">
                {currentUser.initials}
              </span>
              <span className={cn('min-w-0 flex-1', collapsed && 'lg:hidden')}>
                <span className="block truncate text-[13px] font-medium text-foreground">
                  {currentUser.name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {currentUser.role}
                </span>
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-56">
              <DropdownMenuItem onClick={() => onNavigate('team')}>
                <User /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onNavigate('settings')}>
                <Settings /> Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => toast('Sign-out is disabled in this demo workspace.')}>
                <LogOut /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
    </>
  )
}

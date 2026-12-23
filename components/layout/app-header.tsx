'use client'

import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Keyboard,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  User,
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { currentUser } from '@/lib/data'
import { ThemeSwitcher } from '@/components/theme/theme-switcher'
import { GlobalSearch } from './global-search'
import { NotificationsMenu } from './notifications-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface Crumb {
  label: string
  href?: string
}

interface AppHeaderProps {
  crumbs: Crumb[]
  onOpenMobileNav: () => void
  onNavigate: (id: string) => void
}

const iconButton =
  'flex size-9 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-tonal hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60'

export function AppHeader({ crumbs, onOpenMobileNav, onNavigate }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md md:gap-4 md:px-6 xl:px-8">
      <button type="button" onClick={onOpenMobileNav} className={`${iconButton} lg:hidden`}>
        <Menu className="size-5" />
        <span className="sr-only">Open navigation</span>
      </button>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 shrink md:block">
        <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <li className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="text-muted-foreground hover:text-foreground"
            >
              PASS Operations
            </button>
          </li>
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1
            return (
              <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-subtle" />
                {last ? (
                  <span aria-current="page" className="truncate font-medium text-foreground">
                    {c.label}
                  </span>
                ) : c.href ? (
                  <Link href={c.href} className="truncate text-muted-foreground hover:text-foreground">
                    {c.label}
                  </Link>
                ) : (
                  <span className="truncate text-muted-foreground">{c.label}</span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>

      <div className="flex flex-1 justify-end md:justify-center">
        <GlobalSearch onNavigate={onNavigate} />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <NotificationsMenu />

        <DropdownMenu>
          <DropdownMenuTrigger className={`${iconButton} hidden sm:flex`}>
            <CircleHelp className="size-[18px]" strokeWidth={1.75} />
            <span className="sr-only">Help</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onClick={() => toast('Opening the PASS operator handbook…')}>
              <BookOpen /> Operator handbook
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => toast('Shortcuts', { description: '⌘K Search · G then O Overview' })}
            >
              <Keyboard /> Keyboard shortcuts
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('support')}>
              <LifeBuoy /> Contact support
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <span aria-hidden="true" className="mx-1.5 hidden h-6 w-px bg-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg p-1 pr-2 outline-none transition-colors hover:bg-tonal focus-visible:ring-2 focus-visible:ring-ring/60">
            <span className="flex size-8 items-center justify-center rounded-full bg-lime font-display text-xs font-bold text-on-lime">
              {currentUser.initials}
            </span>
            <ChevronDown className="hidden size-3.5 text-muted-foreground sm:block" />
            <span className="sr-only">Open profile menu</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2 py-2">
                <span className="block text-[13px] font-medium text-foreground">
                  {currentUser.name}
                </span>
                <span className="block text-xs font-normal text-muted-foreground">
                  {currentUser.email}
                </span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">Appearance</p>
              <ThemeSwitcher />
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onNavigate('team')}>
              <User /> My profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onNavigate('settings')}>
              <Settings /> Workspace settings
              <DropdownMenuShortcut>⌘,</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => toast('Sign-out is disabled in this demo workspace.')}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  FileClock,
  Inbox,
  LayoutGrid,
  LifeBuoy,
  ReceiptText,
  ScanLine,
  Settings,
  ShieldCheck,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react'
import type { NavGroup, NavItem } from './types'

export const navGroups: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', href: '/', icon: LayoutGrid },
      { id: 'organisers', label: 'Organisers', href: '/organisers', icon: Building2 },
      { id: 'events', label: 'Events', href: '/events', icon: CalendarDays },
      { id: 'event-requests', label: 'Event Requests', href: '/event-requests', icon: Inbox, badge: 2 },
    ],
  },
  {
    label: 'Ticketing',
    items: [
      { id: 'orders', label: 'Orders & Transactions', href: '/orders', icon: ReceiptText },
      { id: 'tickets', label: 'Tickets', href: '/tickets', icon: Ticket },
      { id: 'attendees', label: 'Attendees', href: '/attendees', icon: Users },
    ],
  },
  {
    label: 'Event Operations',
    items: [
      { id: 'scanners', label: 'Scanners & Gates', href: '/scanners', icon: ScanLine },
      { id: 'readiness', label: 'Event Readiness', href: '/readiness', icon: ClipboardCheck },
      { id: 'support', label: 'Support & Incidents', href: '/support', icon: LifeBuoy, badge: 1 },
    ],
  },
  {
    label: 'Business',
    items: [
      { id: 'finance', label: 'Finance', href: '/finance', icon: Wallet },
      { id: 'reports', label: 'Reports', href: '/reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'team', label: 'Team & Permissions', href: '/team', icon: ShieldCheck },
      { id: 'activity', label: 'Activity Logs', href: '/activity', icon: FileClock },
      { id: 'settings', label: 'Settings', href: '/settings', icon: Settings },
    ],
  },
]

export const allNavItems: (NavItem & { group: string })[] = navGroups.flatMap((g) =>
  g.items.map((item) => ({ ...item, group: g.label })),
)
